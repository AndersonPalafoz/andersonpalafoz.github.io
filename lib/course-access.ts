import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  courseOffers,
  courseOfferStudents,
  courseOfferTeacherAssignments,
  coursePurchases,
  enrollments,
  manualAccessGrants,
} from "@/drizzle/schema";
import { isAdminRole } from "@/lib/role-capabilities";
import { previewStudentUser } from "@/lib/role-preview-server";
import { isCourseFree, isExternalCourse } from "@/lib/course-pricing";

export { isCourseFree, isExternalCourse } from "@/lib/course-pricing";

export type CourseAccessCourse = {
  id: number;
  isFree?: boolean | null;
  price?: string | number | null;
  courseType?: number | null;
  deletedAt?: Date | null;
  status?: string | null;
};

export type CourseAccessUser = {
  id: number;
  role?: string | null;
  approvalStatus?: string | null;
  deletedAt?: Date | null;
} | null;

// Gratuidade: critério único em lib/course-pricing.ts (preço manda;
// `isFree=true` com preço > 0 é curso PAGO). Reexportado acima para os
// chamadores existentes.

/**
 * Só admin/superadmin tem escopo global. Professor NÃO é privilegiado por
 * papel (auditoria A5): sem vínculo explícito com o curso, ele é tratado
 * como qualquer aluno — precisa de matrícula/compra/cortesia.
 */
function isPrivilegedRole(role?: string | null): boolean {
  return isAdminRole(role);
}

/**
 * Cursos que o professor gerencia por vínculo explícito: dono
 * (`ownerTeacherId`) ou atribuído (`courseOfferTeacherAssignments`) de uma
 * oferta não excluída do curso — mesmo critério fail-closed de
 * `canManageCourse` (lib/admin-auth.ts). Nome do instrutor nunca é vínculo:
 * é editável no perfil e permitiria assumir curso alheio renomeando-se.
 * Sem oferta vinculada, o conjunto é vazio (fail closed).
 */
export async function getTeacherManagedCourseIds(userId: number): Promise<number[]> {
  if (!Number.isInteger(userId) || userId <= 0) return [];
  const [owned, assignments] = await Promise.all([
    db.query.courseOffers.findMany({
      where: and(eq(courseOffers.ownerTeacherId, userId), isNull(courseOffers.deletedAt)),
      columns: { id: true, courseId: true },
    }),
    db.query.courseOfferTeacherAssignments.findMany({
      where: eq(courseOfferTeacherAssignments.teacherId, userId),
      columns: { offerId: true },
    }),
  ]);
  const ids = new Set<number>(owned.map((offer) => offer.courseId));
  const assignedOfferIds = assignments
    .map((assignment) => assignment.offerId)
    .filter((offerId) => !owned.some((offer) => offer.id === offerId));
  if (assignedOfferIds.length > 0) {
    const assigned = await db.query.courseOffers.findMany({
      where: and(inArray(courseOffers.id, assignedOfferIds), isNull(courseOffers.deletedAt)),
      columns: { courseId: true },
    });
    assigned.forEach((offer) => ids.add(offer.courseId));
  }
  return [...ids].filter((id) => Number.isInteger(id) && id > 0);
}

function isActiveApprovedUser(user: CourseAccessUser): boolean {
  return Boolean(user && !user.deletedAt && user.approvalStatus === "approved");
}

/**
 * Vínculo real com o curso: matrícula ativa/concluída, compra cumprida,
 * liberação manual ou matrícula não cancelada numa oferta. Professor só
 * entra sem matrícula no curso onde tem vínculo explícito de gestão
 * (dono/atribuído de oferta — `getTeacherManagedCourseIds`); admin e
 * superadmin têm escopo global. A simples existência de uma linha de
 * compra ainda não cumprida não basta.
 */
export async function hasCourseEnrollmentAccess(
  rawUser: CourseAccessUser,
  course: CourseAccessCourse | null | undefined,
): Promise<boolean> {
  // "Ver como aluno": sem escopo global de admin/superadmin.
  const user = await previewStudentUser(rawUser);
  if (!course || course.deletedAt || !isActiveApprovedUser(user) || !user) return false;
  if (isPrivilegedRole(user.role)) return true;
  if (course.status != null && course.status !== "published") return false;
  if (user.role === "professor") {
    const managedCourseIds = await getTeacherManagedCourseIds(user.id);
    if (managedCourseIds.includes(course.id)) return true;
    // Professor sem vínculo neste curso cai nas regras de aluno abaixo.
  }

  const [enrollment, purchase, manualGrant] = await Promise.all([
    db.query.enrollments.findFirst({
      where: and(
        eq(enrollments.userId, user.id),
        eq(enrollments.courseId, course.id),
        inArray(enrollments.status, ["active", "completed"]),
      ),
    }),
    db.query.coursePurchases.findFirst({
      where: and(
        eq(coursePurchases.userId, user.id),
        eq(coursePurchases.courseId, course.id),
      ),
    }),
    db.query.manualAccessGrants.findFirst({
      where: and(
        eq(manualAccessGrants.userId, user.id),
        eq(manualAccessGrants.courseId, course.id),
      ),
    }),
  ]);

  if (enrollment || purchase?.fulfilledAt || manualGrant) return true;

  const offers = await db.query.courseOffers.findMany({
    where: and(eq(courseOffers.courseId, course.id), isNull(courseOffers.deletedAt)),
    columns: { id: true },
  });
  if (offers.length === 0) return false;

  const offerStudent = await db.query.courseOfferStudents.findFirst({
    where: and(
      inArray(courseOfferStudents.offerId, offers.map((offer) => offer.id)),
      eq(courseOfferStudents.userId, user.id),
    ),
  });
  return Boolean(offerStudent && offerStudent.status !== "cancelled");
}

/**
 * Acesso ao conteúdo integral de um curso. Curso gratuito NÃO externo
 * continua público para leitura; registrar progresso/certificado usa a
 * regra mais estrita de `hasCourseProgressAccess`.
 *
 * Curso externo/corporativo (tipo 4) NUNCA é público, mesmo gratuito ou
 * com preço zerado: só entra quem tem vínculo real (matrícula ativa/
 * concluída, compra cumprida, cortesia, oferta não cancelada, professor
 * com vínculo de gestão) ou admin/superadmin. Antes, externo gratuito
 * vazava atividades/módulos/aulas/trilha para visitante sem login.
 */
export async function hasCourseContentAccess(
  user: CourseAccessUser,
  course: CourseAccessCourse | null | undefined,
): Promise<boolean> {
  if (!course || course.deletedAt) return false;
  if (course.status != null && course.status !== "published") return hasCourseEnrollmentAccess(user, course);
  if (isExternalCourse(course)) return hasCourseEnrollmentAccess(user, course);
  if (isCourseFree(course)) return true;
  return hasCourseEnrollmentAccess(user, course);
}

/**
 * Progresso, XP, medalhas e certificado exigem conta aprovada e vínculo real
 * com o curso, inclusive quando o curso é gratuito.
 */
export async function hasCourseProgressAccess(
  user: CourseAccessUser,
  course: CourseAccessCourse | null | undefined,
): Promise<boolean> {
  return hasCourseEnrollmentAccess(user, course);
}

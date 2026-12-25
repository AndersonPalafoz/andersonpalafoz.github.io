import { and, eq, inArray, isNull, notInArray, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  courseOffers,
  courseOfferStudents,
  coursePurchases,
  courses,
  enrollments,
  manualAccessGrants,
  materials,
} from "@/drizzle/schema";
import {
  getTeacherManagedCourseIds,
  hasCourseEnrollmentAccess,
  type CourseAccessUser,
} from "@/lib/course-access";
import { effectiveAudience, TEACHER_ONLY_KINDS } from "@/lib/course-layers";
import { isAdminRole } from "@/lib/role-capabilities";
import { isPreviewStudent, previewStudentUser } from "@/lib/role-preview-server";

export type MaterialAccessMaterial = {
  id: number;
  isPublic?: boolean | null;
  courseId?: number | null;
  instructorId?: number | null;
  deletedAt?: Date | null;
  /** Camadas da trilha (0094): gabarito/rubrica/slides do professor. */
  audience?: string | null;
  kind?: string | null;
  downloadable?: boolean | null;
};

function isTeacherMaterial(material: MaterialAccessMaterial): boolean {
  return effectiveAudience(material) === "professor";
}

function canAccessTeacherMaterial(
  user: CourseAccessUser,
  material: MaterialAccessMaterial,
): boolean {
  if (!user || user.deletedAt || user.approvalStatus !== "approved") return false;
  if (isAdminRole(user.role)) return true;
  return user.role === "professor" && material.instructorId === user.id;
}

/**
 * Só admin/superadmin tem escopo global. Professor NÃO é privilegiado por
 * papel (auditoria A5): material do aluno de curso alheio exige o mesmo
 * vínculo de qualquer aluno (matrícula/compra/cortesia) ou vínculo
 * explícito de gestão do curso (dono/atribuído de oferta, via
 * `hasCourseEnrollmentAccess`).
 */
function isGlobalAdmin(user: CourseAccessUser): boolean {
  return Boolean(
    user &&
      !user.deletedAt &&
      user.approvalStatus === "approved" &&
      isAdminRole(user.role),
  );
}

/**
 * Um material só é acessível quando é público ou quando existe um vínculo
 * verificável: liberação manual do material/curso ou acesso real ao curso.
 * A URL do arquivo nunca deve ser enviada antes desta checagem.
 */
export async function hasMaterialAccess(
  rawUser: CourseAccessUser,
  material: MaterialAccessMaterial | null | undefined,
): Promise<boolean> {
  if (!material || material.deletedAt) return false;
  // "Ver como aluno": admin/superadmin decide pelas regras de aluno.
  const user = await previewStudentUser(rawUser);
  // Material do professor (gabarito/rubrica/slides) nunca é do aluno:
  // nem público por erro de cadastro, nem por liberação manual, nem por
  // matrícula no curso. Só admin/superadmin e o professor autor.
  if (isTeacherMaterial(material)) return canAccessTeacherMaterial(user, material);
  if (material.isPublic) return true;
  if (!user || user.deletedAt || user.approvalStatus !== "approved") return false;
  if (isGlobalAdmin(user)) return true;
  if (!isPreviewStudent(user) && material.instructorId === user.id) return true;

  const manualGrant = await db.query.manualAccessGrants.findFirst({
    where: and(
      eq(manualAccessGrants.userId, user.id),
      or(
        eq(manualAccessGrants.materialId, material.id),
        material.courseId ? eq(manualAccessGrants.courseId, material.courseId) : undefined,
      ),
    ),
  });
  if (manualGrant) return true;
  if (!material.courseId) return false;

  const course = await db.query.courses.findFirst({
    where: and(eq(courses.id, material.courseId), isNull(courses.deletedAt)),
  });
  return hasCourseEnrollmentAccess(user, course);
}

/** IDs de cursos aos quais o usuário tem vínculo, para filtrar listagens. */
export async function getAccessibleCourseIds(rawUser: CourseAccessUser): Promise<number[]> {
  const user = await previewStudentUser(rawUser);
  if (!user || user.deletedAt || user.approvalStatus !== "approved") return [];

  const [enrollmentRows, purchaseRows, grantRows, offerRows] = await Promise.all([
    db
      .select({ courseId: enrollments.courseId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.userId, user.id),
          inArray(enrollments.status, ["active", "completed"]),
        ),
      ),
    db
      .select({ courseId: coursePurchases.courseId, fulfilledAt: coursePurchases.fulfilledAt })
      .from(coursePurchases)
      .where(eq(coursePurchases.userId, user.id)),
    db
      .select({ courseId: manualAccessGrants.courseId })
      .from(manualAccessGrants)
      .where(eq(manualAccessGrants.userId, user.id)),
    db
      .select({ courseId: courseOffers.courseId, status: courseOfferStudents.status })
      .from(courseOfferStudents)
      .innerJoin(courseOffers, eq(courseOfferStudents.offerId, courseOffers.id))
      .where(and(eq(courseOfferStudents.userId, user.id), isNull(courseOffers.deletedAt))),
  ]);

  // Professor também lista o material do aluno dos cursos que gerencia por
  // vínculo explícito (dono/atribuído de oferta) — nunca de todos os cursos.
  const managedCourseIds =
    user.role === "professor" ? await getTeacherManagedCourseIds(user.id) : [];

  return Array.from(
    new Set(
      [
        ...enrollmentRows.map((row) => row.courseId),
        ...purchaseRows.filter((row) => row.fulfilledAt).map((row) => row.courseId),
        ...grantRows.map((row) => row.courseId),
        ...offerRows.filter((row) => row.status !== "cancelled").map((row) => row.courseId),
        ...managedCourseIds,
      ].filter((id): id is number => id !== null && Number.isInteger(id) && id > 0),
    ),
  );
}

/** IDs de materiais liberados manualmente para o usuário. */
export async function getManuallyGrantedMaterialIds(user: CourseAccessUser): Promise<number[]> {
  if (!user || user.deletedAt || user.approvalStatus !== "approved") return [];
  const rows = await db
    .select({ materialId: manualAccessGrants.materialId })
    .from(manualAccessGrants)
    .where(eq(manualAccessGrants.userId, user.id));
  return rows
    .map((row) => row.materialId)
    .filter((id): id is number => id !== null && Number.isInteger(id) && id > 0);
}

export function materialAccessWhere(user: CourseAccessUser, courseIds: number[], materialIds: number[]) {
  // Admin/superadmin vê tudo. Professor NÃO vê todo material do aluno
  // (auditoria A5): só público, o dos cursos vinculados (matrícula/compra/
  // cortesia/gestão explícita — `getAccessibleCourseIds`), o liberado
  // manualmente e o próprio material (inclusive do professor, como autor)
  // — nunca o gabarito nem o material do aluno de outro professor/curso.
  if (isGlobalAdmin(user)) {
    return isNull(materials.deletedAt);
  }
  const studentMaterial = and(
    or(isNull(materials.audience), eq(materials.audience, "aluno")),
    or(isNull(materials.kind), notInArray(materials.kind, [...TEACHER_ONLY_KINDS])),
  );
  const conditions = [eq(materials.isPublic, true)];
  if (courseIds.length > 0) conditions.push(inArray(materials.courseId, courseIds));
  if (materialIds.length > 0) conditions.push(inArray(materials.id, materialIds));
  const approvedUser =
    user && !user.deletedAt && user.approvalStatus === "approved" ? user : null;
  if (approvedUser?.role === "professor") {
    return and(
      isNull(materials.deletedAt),
      or(
        and(studentMaterial, or(...conditions)),
        eq(materials.instructorId, approvedUser.id),
      ),
    );
  }
  if (approvedUser && !isPreviewStudent(approvedUser)) {
    conditions.push(eq(materials.instructorId, approvedUser.id));
  }
  return and(isNull(materials.deletedAt), studentMaterial, or(...conditions));
}

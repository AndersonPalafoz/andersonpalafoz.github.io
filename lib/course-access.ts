import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  courseOffers,
  courseOfferStudents,
  coursePurchases,
  enrollments,
  manualAccessGrants,
} from "@/drizzle/schema";

export type CourseAccessCourse = {
  id: number;
  isFree?: boolean | null;
  price?: string | number | null;
  deletedAt?: Date | null;
};

export type CourseAccessUser = {
  id: number;
  role?: string | null;
  approvalStatus?: string | null;
  deletedAt?: Date | null;
} | null;

/**
 * Mesmo critério de gratuidade da matrícula (app/api/enrollments/route.ts):
 * curso gratuito é o marcado como tal ou com preço zerado.
 */
export function isCourseFree(course: CourseAccessCourse): boolean {
  return course.isFree === true || Number(course.price || 0) <= 0;
}

function isPrivilegedRole(role?: string | null): boolean {
  return role === "admin" || role === "super_admin" || role === "professor";
}

function isActiveApprovedUser(user: CourseAccessUser): boolean {
  return Boolean(user && !user.deletedAt && user.approvalStatus === "approved");
}

/**
 * Vínculo real do aluno com o curso: matrícula ativa/concluída, compra
 * cumprida, liberação manual ou matrícula não cancelada numa oferta.
 * A simples existência de uma linha de compra ainda não cumprida não basta.
 */
export async function hasCourseEnrollmentAccess(
  user: CourseAccessUser,
  course: CourseAccessCourse | null | undefined,
): Promise<boolean> {
  if (!course || course.deletedAt || !isActiveApprovedUser(user) || !user) return false;
  if (isPrivilegedRole(user.role)) return true;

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
 * Acesso ao conteúdo integral de um curso. Curso gratuito continua público
 * para leitura; registrar progresso/certificado usa a regra mais estrita de
 * `hasCourseProgressAccess`.
 */
export async function hasCourseContentAccess(
  user: CourseAccessUser,
  course: CourseAccessCourse | null | undefined,
): Promise<boolean> {
  if (!course || course.deletedAt) return false;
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

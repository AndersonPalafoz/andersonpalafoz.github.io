import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { courseOffers, courseOfferStudents, coursePurchases, enrollments } from "@/drizzle/schema";

export type CourseAccessCourse = {
  id: number;
  isFree?: boolean | null;
  price?: string | number | null;
  deletedAt?: Date | null;
};

export type CourseAccessUser = {
  id: number;
  role?: string | null;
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

/**
 * Acesso ao CONTEÚDO INTEGRAL de um curso (aulas, vídeo, áudio, materiais
 * e atividades). Verificado no servidor, a cada requisição.
 *
 * - Curso gratuito/público: público, sem login.
 * - Curso pago: exige login + um vínculo válido — matrícula ativa ou
 *   concluída, compra com `fulfilledAt`, liberação manual ativa
 *   (`paid_access_grants`) ou matrícula em oferta da turma — ou papel
 *   privilegiado (admin ou professor, mesmo precedente da rota de
 *   detalhe da aula para cursos externos).
 * - Curso excluído (`deletedAt`): sem acesso.
 */
export async function hasCourseContentAccess(user: CourseAccessUser, course: CourseAccessCourse | null | undefined): Promise<boolean> {
  if (!course || course.deletedAt) return false;
  if (isCourseFree(course)) return true;
  if (!user) return false;
  if (isPrivilegedRole(user.role)) return true;

  const [enrollment, purchase] = await Promise.all([
    db.query.enrollments.findFirst({
      where: and(eq(enrollments.userId, user.id), eq(enrollments.courseId, course.id)),
    }),
    db.query.coursePurchases.findFirst({
      where: and(eq(coursePurchases.userId, user.id), eq(coursePurchases.courseId, course.id)),
    }),
  ]);
  if (enrollment && (enrollment.status === "active" || enrollment.status === "completed")) return true;
  if (purchase?.fulfilledAt) return true;

  // Liberação manual de acesso pago. A tabela `paid_access_grants` não
  // está no schema drizzle; mesmo padrão (SQL cru com fallback) da rota
  // de matrículas (app/api/enrollments/route.ts).
  const grants = await db
    .execute(
      sql`SELECT 1 FROM paid_access_grants WHERE user_id = ${user.id} AND (course_id = ${course.id} OR course_id IS NULL) AND status = 'active' LIMIT 1`
    )
    .catch(() => null);
  const grantRows = Array.isArray(grants) ? grants : ((grants as { rows?: unknown[] } | null)?.rows ?? []);
  if (grantRows.length > 0) return true;

  // Matrícula em uma oferta (turma) deste curso.
  const offers = await db.query.courseOffers.findMany({
    where: and(eq(courseOffers.courseId, course.id), isNull(courseOffers.deletedAt)),
    columns: { id: true },
  });
  if (offers.length > 0) {
    const offerStudent = await db.query.courseOfferStudents.findFirst({
      where: and(
        inArray(courseOfferStudents.offerId, offers.map((offer) => offer.id)),
        eq(courseOfferStudents.userId, user.id)
      ),
    });
    if (offerStudent && offerStudent.status !== "cancelled") return true;
  }

  return false;
}

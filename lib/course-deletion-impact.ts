import { and, count, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  certificates,
  coursePurchases,
  enrollments,
  manualAccessGrants,
} from "@/drizzle/schema";

/**
 * Impacto de mandar um curso para a lixeira / excluir definitivamente.
 * Matrícula ativa ou concluída, compra cumprida (Stripe), cortesia e
 * certificado são vínculos que NÃO podem sumir em silêncio: a lixeira
 * exige confirmação reforçada com estas contagens e a exclusão
 * definitiva é bloqueada enquanto qualquer um deles existir.
 */
export interface CourseDeletionImpact {
  activeEnrollments: number;
  completedEnrollments: number;
  fulfilledPurchases: number;
  manualGrants: number;
  certificates: number;
  total: number;
}

export async function getCourseDeletionImpact(courseId: number): Promise<CourseDeletionImpact> {
  const [enrollmentRows, purchaseRows, grantRows, certificateRows] = await Promise.all([
    db
      .select({ status: enrollments.status, total: count() })
      .from(enrollments)
      .where(and(eq(enrollments.courseId, courseId), inArray(enrollments.status, ["active", "completed"])))
      .groupBy(enrollments.status),
    db
      .select({ total: count() })
      .from(coursePurchases)
      .where(and(eq(coursePurchases.courseId, courseId), isNotNull(coursePurchases.fulfilledAt))),
    db
      .select({ total: count() })
      .from(manualAccessGrants)
      .where(eq(manualAccessGrants.courseId, courseId)),
    db
      .select({ total: count() })
      .from(certificates)
      .where(eq(certificates.courseId, courseId)),
  ]);

  const activeEnrollments = enrollmentRows.find((row) => row.status === "active")?.total ?? 0;
  const completedEnrollments = enrollmentRows.find((row) => row.status === "completed")?.total ?? 0;
  const fulfilledPurchases = purchaseRows[0]?.total ?? 0;
  const manualGrants = grantRows[0]?.total ?? 0;
  const certificateCount = certificateRows[0]?.total ?? 0;

  return {
    activeEnrollments,
    completedEnrollments,
    fulfilledPurchases,
    manualGrants,
    certificates: certificateCount,
    total: activeEnrollments + completedEnrollments + fulfilledPurchases + manualGrants + certificateCount,
  };
}

export function describeCourseDeletionImpact(impact: CourseDeletionImpact): string {
  const parts: string[] = [];
  if (impact.activeEnrollments > 0) parts.push(`${impact.activeEnrollments} matrícula(s) ativa(s)`);
  if (impact.completedEnrollments > 0) parts.push(`${impact.completedEnrollments} matrícula(s) concluída(s)`);
  if (impact.fulfilledPurchases > 0) parts.push(`${impact.fulfilledPurchases} compra(s) paga(s)`);
  if (impact.manualGrants > 0) parts.push(`${impact.manualGrants} cortesia(s)`);
  if (impact.certificates > 0) parts.push(`${impact.certificates} certificado(s) emitido(s)`);
  return parts.join(", ");
}

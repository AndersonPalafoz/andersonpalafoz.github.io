import { and, eq, ilike, isNotNull, ne, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  adminActivityLogs,
  courseOfferStudents,
  coursePurchases,
  enrollments,
  manualAccessGrants,
} from "@/drizzle/schema";
import { ensureEnrollmentCancelledStatus } from "@/lib/enrollment-status-schema";

/**
 * Revogação do acesso concedido por uma compra Stripe reembolsada ou
 * contestada (chargeback). Idempotente: reentrega do webhook não revoga
 * duas vezes nem apaga o que já foi revogado.
 *
 * - Curso: a compra perde `fulfilledAt`; matrícula/oferta criadas por ela
 *   são canceladas somente se nenhuma outra compra cumprida nem cortesia
 *   sustenta o acesso. Progresso é preservado.
 * - Material: apaga somente a concessão cuja justificativa é exatamente a
 *   compra desta sessão. Cortesia do superadmin tem outra justificativa e
 *   nunca é apagada por reembolso.
 */
export async function revokeStripePurchaseAccess(input: {
  stripeCheckoutSessionId: string;
  stripePaymentIntentId?: string | null;
  offerId?: number | null;
  offerIds?: number[];
  eventType: string;
}): Promise<{ revokedCourse: boolean; revokedMaterial: boolean }> {
  await ensureEnrollmentCancelledStatus();
  const sessionId = input.stripeCheckoutSessionId;
  let revokedCourse = false;
  let revokedMaterial = false;

  const purchases = await db.query.coursePurchases.findMany({
    where: or(eq(coursePurchases.stripeCheckoutSessionId, sessionId), ilike(coursePurchases.stripeCheckoutSessionId, `${sessionId}#c%`)),
  });
  for (const purchase of purchases) {
  if (purchase?.fulfilledAt) {
    await db
      .update(coursePurchases)
      .set({ fulfilledAt: null })
      .where(eq(coursePurchases.id, purchase.id));
    revokedCourse = true;

    const [otherPurchase, courtesy] = await Promise.all([
      db.query.coursePurchases.findFirst({
        where: and(
          eq(coursePurchases.userId, purchase.userId),
          eq(coursePurchases.courseId, purchase.courseId),
          ne(coursePurchases.id, purchase.id),
          isNotNull(coursePurchases.fulfilledAt),
        ),
        columns: { id: true },
      }),
      db.query.manualAccessGrants.findFirst({
        where: and(
          eq(manualAccessGrants.userId, purchase.userId),
          eq(manualAccessGrants.courseId, purchase.courseId),
        ),
        columns: { id: true },
      }),
    ]);

    if (!otherPurchase && !courtesy) {
      await db
        .update(enrollments)
        .set({ status: "cancelled" })
        .where(
          and(
            eq(enrollments.userId, purchase.userId),
            eq(enrollments.courseId, purchase.courseId),
            eq(enrollments.status, "active"),
          ),
        );
      for (const offerId of [...(input.offerId?[input.offerId]:[]), ...(input.offerIds||[])]) {
        await db
          .update(courseOfferStudents)
          .set({ status: "cancelled" })
          .where(
            and(
              eq(courseOfferStudents.offerId, offerId),
              eq(courseOfferStudents.userId, purchase.userId),
              eq(courseOfferStudents.status, "active"),
            ),
          );
      }
    }
  }
  }
  const purchase = purchases[0];

  const deletedGrants = await db
    .delete(manualAccessGrants)
    .where(eq(manualAccessGrants.reason, `Compra via Stripe (sessão ${sessionId})`))
    .returning({ id: manualAccessGrants.id, userId: manualAccessGrants.userId, materialId: manualAccessGrants.materialId });
  revokedMaterial = deletedGrants.length > 0;

  if (revokedCourse || revokedMaterial) {
    await db.insert(adminActivityLogs).values({
      userId: purchase?.userId ?? deletedGrants[0]?.userId ?? null,
      action: "stripe_refund_revoke",
      targetType: revokedCourse ? "course" : "material",
      targetIds: JSON.stringify(revokedCourse ? purchases.map(p=>p.courseId) : deletedGrants.map((grant) => grant.materialId)),
      details: JSON.stringify({
        eventType: input.eventType,
        stripeCheckoutSessionId: sessionId,
        stripePaymentIntentId: input.stripePaymentIntentId ?? null,
      }),
    });
  }

  return { revokedCourse, revokedMaterial };
}

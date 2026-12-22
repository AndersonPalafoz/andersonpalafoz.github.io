import { and, eq, inArray } from "drizzle-orm";
import { courseOffers, courseOfferStudents, enrollments } from "@/drizzle/schema";
import type { db } from "@/lib/db";

/**
 * Fonte única de status/conclusão da matrícula (22/12/2026).
 *
 * A matrícula da oferta (course_offer_students) manda; a matrícula legada
 * (enrollments) é espelho para o acesso ao curso interno. Toda escrita de
 * status passa por aqui, dentro da mesma transação da escrita principal —
 * as duas trilhas nunca divergem por falha no meio.
 */

export type EnrollmentSyncStatus = "active" | "completed" | "paused" | "cancelled";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export function normalizeEnrollmentStatus(value: unknown): EnrollmentSyncStatus | null {
  const raw = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (raw === "active" || raw === "ativo") return "active";
  if (raw === "completed" || raw === "concluido" || raw === "concluído") return "completed";
  if (raw === "paused" || raw === "pausado" || raw === "inactive" || raw === "inativo") return "paused";
  if (raw === "cancelled" || raw === "canceled" || raw === "cancelado") return "cancelled";
  return null;
}

/** Espelha o status da oferta na matrícula legada do mesmo aluno/curso. */
export async function mirrorEnrollmentStatus(
  tx: Tx,
  input: { userId: number | null | undefined; courseId: number; status: EnrollmentSyncStatus },
) {
  if (!input.userId) return;
  await tx
    .update(enrollments)
    .set({
      status: input.status,
      completedAt: input.status === "completed" ? new Date() : null,
    })
    .where(and(eq(enrollments.userId, input.userId), eq(enrollments.courseId, input.courseId)));
}

/** Espelha o status legado nas matrículas de oferta do mesmo aluno/curso. */
export async function mirrorOfferStudentStatus(
  tx: Tx,
  input: { userId: number; courseId: number; status: EnrollmentSyncStatus },
) {
  const offers = await tx
    .select({ id: courseOffers.id })
    .from(courseOffers)
    .where(eq(courseOffers.courseId, input.courseId));
  if (!offers.length) return;
  await tx
    .update(courseOfferStudents)
    .set({
      // Vocabulário da oferta: active | inactive | completed | cancelled.
      status: input.status === "paused" ? "inactive" : input.status,
      completedAt: input.status === "completed" ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(courseOfferStudents.userId, input.userId),
        inArray(courseOfferStudents.offerId, offers.map((offer) => offer.id)),
      ),
    );
}

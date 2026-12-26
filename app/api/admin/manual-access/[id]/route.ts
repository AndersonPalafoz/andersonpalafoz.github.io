import { NextResponse } from "next/server";
import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { requireSuperAdminUser } from "@/lib/superadmin-user";
import { db } from "@/lib/db";
import { isStripePurchaseGrant } from "@/lib/manual-access";
import { ensureEnrollmentCancelledStatus } from "@/lib/enrollment-status-schema";
import {
  adminAuditLogs,
  courseOffers,
  courseOfferStudents,
  coursePurchases,
  enrollments,
  manualAccessGrants,
  users,
} from "@/drizzle/schema";

/**
 * Revogar cortesia (só superadministrador):
 * - compra paga via Stripe nunca é revogada aqui — reembolso é outro fluxo;
 * - curso: apaga a concessão e cancela a matrícula da cortesia somente se
 *   nenhuma compra cumprida e nenhuma oferta ativa sustentarem o acesso.
 *   Progresso/histórico da matrícula são preservados (status "cancelled"),
 *   e uma cortesia futura reativa a mesma matrícula;
 * - se compra/oferta sustenta o acesso, a matrícula fica e a resposta avisa
 *   que o aluno continua com acesso por esse outro vínculo;
 * - material: apaga só a concessão (não há matrícula de material).
 */
export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireSuperAdminUser();
    if (!admin) return NextResponse.json({ error: "Acesso restrito ao super administrador." }, { status: 403 });

    const grantId = Number((await context.params).id);
    if (!Number.isInteger(grantId) || grantId < 1) return NextResponse.json({ error: "ID de concessão inválido." }, { status: 400 });

    const grant = await db.query.manualAccessGrants.findFirst({ where: eq(manualAccessGrants.id, grantId) });
    if (!grant) return NextResponse.json({ error: "Concessão não encontrada." }, { status: 404 });

    if (isStripePurchaseGrant(grant.reason)) {
      return NextResponse.json(
        { error: "Isto é uma compra paga, não uma cortesia. Compra não se revoga nesta tela; para devolver o dinheiro, use o reembolso." },
        { status: 409 },
      );
    }

    const targetUser = await db.query.users.findFirst({ where: eq(users.id, grant.userId) });

    let accessKeptBy: "compra" | "oferta" | "conclusao" | null = null;
    if (grant.courseId) {
      const purchase = await db.query.coursePurchases.findFirst({
        where: and(
          eq(coursePurchases.userId, grant.userId),
          eq(coursePurchases.courseId, grant.courseId),
        ),
      });
      if (purchase?.fulfilledAt) {
        accessKeptBy = "compra";
      } else if (
        await db.query.enrollments.findFirst({
          where: and(
            eq(enrollments.userId, grant.userId),
            eq(enrollments.courseId, grant.courseId),
            eq(enrollments.status, "completed"),
          ),
        })
      ) {
        // Conclusão não se apaga ao revogar cortesia: certificado e
        // histórico do aluno ficam, e o acesso de concluinte permanece.
        accessKeptBy = "conclusao";
      } else {
        const offers = await db.query.courseOffers.findMany({
          where: and(eq(courseOffers.courseId, grant.courseId), isNull(courseOffers.deletedAt)),
          columns: { id: true },
        });
        if (offers.length > 0) {
          const offerStudent = await db.query.courseOfferStudents.findFirst({
            where: and(
              inArray(courseOfferStudents.offerId, offers.map((offer) => offer.id)),
              eq(courseOfferStudents.userId, grant.userId),
              ne(courseOfferStudents.status, "cancelled"),
            ),
          });
          if (offerStudent) accessKeptBy = "oferta";
        }
      }
    }

    await ensureEnrollmentCancelledStatus();
    const enrollmentCancelled = await db.transaction(async (tx) => {
      await tx.delete(manualAccessGrants).where(eq(manualAccessGrants.id, grantId));

      let cancelled = false;
      if (grant.courseId && !accessKeptBy) {
        const updated = await tx
          .update(enrollments)
          .set({ status: "cancelled" })
          .where(
            and(
              eq(enrollments.userId, grant.userId),
              eq(enrollments.courseId, grant.courseId),
              inArray(enrollments.status, ["active", "paused"]),
            ),
          )
          .returning({ id: enrollments.id });
        cancelled = updated.length > 0;
      }

      await tx.insert(adminAuditLogs).values({
        adminEmail: admin.email || "superadministrador",
        action: "manual_access_revoke",
        targetName: targetUser?.name || null,
        targetEmail: targetUser?.email || null,
        details: JSON.stringify({
          grantId,
          userId: grant.userId,
          courseId: grant.courseId,
          materialId: grant.materialId,
          reason: grant.reason,
          source: "cortesia",
          enrollmentCancelled: cancelled,
          accessKeptBy,
        }),
      });

      return cancelled;
    });

    const message = accessKeptBy === "compra"
      ? "Cortesia revogada. O aluno continua com acesso porque comprou o curso."
      : accessKeptBy === "oferta"
        ? "Cortesia revogada. O aluno continua com acesso pela turma/oferta dele."
        : accessKeptBy === "conclusao"
          ? "Cortesia revogada. O aluno já concluiu o curso, então a conclusão e o acesso de concluinte ficam."
        : "Cortesia revogada e acesso retirado.";

    return NextResponse.json({
      success: true,
      message,
      enrollmentCancelled,
      accessKeptBy,
    });
  } catch (error) {
    console.error("Erro ao revogar cortesia de acesso:", error);
    return NextResponse.json({ error: "Não foi possível revogar a cortesia. Tente novamente." }, { status: 500 });
  }
}

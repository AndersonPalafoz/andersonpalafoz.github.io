import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { coupons } from "@/drizzle/schema";
import { getStripe } from "@/lib/stripe";
import { requireSuperAdminUser } from "@/lib/superadmin-user";
import { ADMIN_AUDIT_ACTIONS, logAdminActivity } from "@/lib/admin-audit";

function isMissingStripeResource(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; statusCode?: unknown; message?: unknown };
  return (
    candidate.code === "resource_missing" ||
    candidate.statusCode === 404 ||
    (typeof candidate.message === "string" && /no such (coupon|promotion)/i.test(candidate.message))
  );
}

/**
 * Desativa um cupom sem deixar os dois lados divergentes (reauditoria M4).
 *
 * O registro local é inativado primeiro (fail-closed: o webhook passa a
 * recusar o cupom mesmo se o Stripe falhar depois). Em seguida os
 * promotion codes ativos são desativados e o coupon é deletado no Stripe,
 * tolerando "já deletado". Repetir a chamada em cupom já inativo refaz a
 * limpeza no Stripe, então uma falha parcial tem conserto pela mesma rota.
 */
export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSuperAdminUser();
    if (!user) return NextResponse.json({ error: "Acesso restrito ao superadministrador." }, { status: 403 });
    const id = Number((await context.params).id);
    if (!Number.isInteger(id) || id < 1) return NextResponse.json({ error: "Cupom inválido." }, { status: 400 });
    const coupon = await db.query.coupons.findFirst({ where: eq(coupons.id, id) });
    if (!coupon) return NextResponse.json({ error: "Cupom não encontrado." }, { status: 404 });

    const [updated] = coupon.active
      ? await db.update(coupons).set({ active: false, updatedAt: new Date() }).where(eq(coupons.id, id)).returning()
      : [coupon];

    const stripe = getStripe();
    try {
      const promotionCodes = await stripe.promotionCodes.list({
        coupon: coupon.stripeCouponId,
        active: true,
        limit: 100,
      });
      for (const promotionCode of promotionCodes.data) {
        await stripe.promotionCodes.update(promotionCode.id, { active: false });
      }
      await stripe.coupons.del(coupon.stripeCouponId);
    } catch (stripeError) {
      if (!isMissingStripeResource(stripeError)) {
        console.error(
          "Cupom inativado localmente, mas a limpeza no Stripe falhou:",
          stripeError instanceof Error ? stripeError.message : "unknown_error",
        );
        return NextResponse.json(
          {
            coupon: updated,
            error: "O cupom foi inativado no site, mas a limpeza no Stripe falhou. Tente desativar de novo para concluir.",
          },
          { status: 502 },
        );
      }
    }

    await logAdminActivity({
      adminEmail: user.email ?? "",
      action: ADMIN_AUDIT_ACTIONS.SOFT_DELETE,
      targetName: "Cupom Stripe",
      details: "Cupom desativado no site e no Stripe (promotion codes inativos, coupon deletado ou já ausente).",
    });
    return NextResponse.json({ coupon: updated });
  } catch (error) {
    console.error("Erro ao desativar cupom:", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json({ error: "Não foi possível desativar o cupom." }, { status: 500 });
  }
}

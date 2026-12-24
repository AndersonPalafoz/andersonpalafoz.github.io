import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { coupons } from "@/drizzle/schema";
import { getStripe } from "@/lib/stripe";
import { requireSuperAdminUser } from "@/lib/superadmin-user";
import { ADMIN_AUDIT_ACTIONS, logAdminActivity } from "@/lib/admin-audit";
import {
  type LocalCouponSyncFields,
  mapPromotionCodeToLocalCoupon,
  promotionCouponId,
} from "@/lib/stripe-coupon-sync";

/**
 * Registra localmente os cupons que já existem no Stripe (reauditoria A2).
 *
 * Cupom criado no painel do Stripe é digitável no checkout, mas o webhook
 * exige registro local ativo e idêntico — sem sincronizar, o cliente paga
 * com desconto e não recebe acesso. A sincronização é idempotente, não
 * recria nada no Stripe, não devolve códigos digitáveis e inativa local
 * quem não tem mais promotion code ativo (só com a listagem completa).
 */
export async function POST() {
  try {
    const user = await requireSuperAdminUser();
    if (!user) {
      return NextResponse.json(
        { error: "Acesso restrito ao superadministrador." },
        { status: 403 },
      );
    }

    const stripe = getStripe();
    const promotionCodes = [];
    let startingAfter: string | undefined;
    let complete = false;
    // Teto de segurança: 10 páginas × 100. Se passar disso, sincroniza o
    // que leu, mas não inativa ninguém por ausência.
    for (let page = 0; page < 10; page += 1) {
      const result = await stripe.promotionCodes.list({
        active: true,
        limit: 100,
        expand: ["data.promotion.coupon"],
        ...(startingAfter ? { starting_after: startingAfter } : {}),
      });
      promotionCodes.push(...result.data);
      if (!result.has_more) {
        complete = true;
        break;
      }
      startingAfter = result.data[result.data.length - 1]?.id;
      if (!startingAfter) break;
    }

    const seenStripeCouponIds = new Set<string>();
    const mapped: LocalCouponSyncFields[] = [];
    let skipped = 0;
    for (const promotionCode of promotionCodes) {
      const couponId = promotionCouponId(promotionCode);
      if (couponId) seenStripeCouponIds.add(couponId);
      const fields = mapPromotionCodeToLocalCoupon(promotionCode);
      if (!fields) {
        skipped += 1;
        continue;
      }
      mapped.push(fields);
    }

    const summary = await db.transaction(async (tx) => {
      const localCoupons = await tx.select().from(coupons);
      const byStripeId = new Map(localCoupons.map((coupon) => [coupon.stripeCouponId, coupon]));
      const byCode = new Map(localCoupons.map((coupon) => [coupon.code.toUpperCase(), coupon]));
      let imported = 0;
      let updated = 0;
      let conflicts = 0;
      let deactivated = 0;

      for (const fields of mapped) {
        const existingByStripe = byStripeId.get(fields.stripeCouponId);
        const existingByCode = byCode.get(fields.code);
        // Mesmo código apontando para outro cupom, ou mesmo cupom com
        // outro código: não sobrescrever — o webhook recusaria o resgate.
        if (
          (existingByCode && existingByCode.stripeCouponId !== fields.stripeCouponId) ||
          (existingByStripe && existingByStripe.code.toUpperCase() !== fields.code)
        ) {
          conflicts += 1;
          continue;
        }
        if (existingByStripe) {
          await tx
            .update(coupons)
            .set({ ...fields, updatedAt: new Date() })
            .where(eq(coupons.id, existingByStripe.id));
          updated += 1;
        } else {
          await tx.insert(coupons).values({ ...fields, createdBy: user.id });
          imported += 1;
        }
      }

      if (complete) {
        for (const local of localCoupons) {
          if (local.active && !seenStripeCouponIds.has(local.stripeCouponId)) {
            await tx
              .update(coupons)
              .set({ active: false, updatedAt: new Date() })
              .where(eq(coupons.id, local.id));
            deactivated += 1;
          }
        }
      }

      return { imported, updated, conflicts, deactivated };
    });

    await logAdminActivity({
      adminEmail: user.email ?? "",
      action: ADMIN_AUDIT_ACTIONS.CREATE,
      targetName: "Cupons Stripe",
      details:
        `Sincronização de cupons: ${summary.imported} importado(s), ` +
        `${summary.updated} atualizado(s), ${summary.deactivated} inativado(s), ` +
        `${summary.conflicts} conflito(s), ${skipped} ignorado(s)` +
        `${complete ? "" : " (listagem parcial)"}.`,
    });

    return NextResponse.json(
      { ...summary, skipped, complete },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error(
      "Erro ao sincronizar cupons:",
      error instanceof Error ? error.message : "unknown_error",
    );
    return NextResponse.json(
      { error: "Não foi possível sincronizar os cupons com o Stripe." },
      { status: 502 },
    );
  }
}

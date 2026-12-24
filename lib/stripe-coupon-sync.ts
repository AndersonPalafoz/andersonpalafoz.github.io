import type Stripe from "stripe";

/**
 * Sincronização Stripe → registro local de cupons (reauditoria A2).
 *
 * Cupons criados direto no painel do Stripe têm promotion code digitável,
 * mas o webhook só libera compra com registro local correspondente. Sem
 * sincronizar, o cliente paga com desconto e não recebe acesso. Esta
 * função pura traduz um Promotion Code ativo (com o Coupon expandido)
 * para os campos da tabela local; qualquer divergência do contrato
 * (duração, moeda, desconto) vira `null` e o cupom é ignorado — nunca
 * importado pela metade. O código digitável nunca vai para log/auditoria.
 */
export interface LocalCouponSyncFields {
  code: string;
  stripeCouponId: string;
  percentOff: string | null;
  amountOff: string | null;
  currency: string;
  maxRedemptions: number | null;
  redeemBy: Date | null;
  active: true;
}

function minPositive(values: Array<number | null | undefined>): number | null {
  const valid = values.filter(
    (value): value is number => typeof value === "number" && Number.isInteger(value) && value > 0,
  );
  return valid.length ? Math.min(...valid) : null;
}

function minTimestamp(values: Array<number | null | undefined>): Date | null {
  const valid = values.filter(
    (value): value is number => typeof value === "number" && Number.isFinite(value) && value > 0,
  );
  return valid.length ? new Date(Math.min(...valid) * 1000) : null;
}

export function mapPromotionCodeToLocalCoupon(
  promotionCode: Stripe.PromotionCode,
): LocalCouponSyncFields | null {
  if (!promotionCode.active) return null;
  const code = String(promotionCode.code || "").trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,64}$/.test(code)) return null;

  const coupon = promotionCode.promotion?.coupon;
  if (!coupon || typeof coupon === "string") return null;
  if ((coupon as unknown as Stripe.DeletedCoupon).deleted) return null;
  // Só cupom de uso único entra: é o contrato do webhook/limite por usuário.
  if (coupon.duration !== "once") return null;
  if (!coupon.valid) return null;

  const percentOff = coupon.percent_off;
  const amountOff = coupon.amount_off;
  if ((percentOff == null) === (amountOff == null)) return null;
  if (percentOff != null && (!Number.isFinite(percentOff) || percentOff <= 0 || percentOff > 100)) {
    return null;
  }
  if (amountOff != null && (!Number.isInteger(amountOff) || amountOff <= 0)) return null;
  const currency = (coupon.currency || "brl").toLowerCase();
  if (currency !== "brl") return null;

  return {
    code,
    stripeCouponId: coupon.id,
    percentOff: percentOff == null ? null : String(percentOff),
    amountOff: amountOff == null ? null : String(amountOff),
    currency: "brl",
    maxRedemptions: minPositive([promotionCode.max_redemptions, coupon.max_redemptions]),
    redeemBy: minTimestamp([promotionCode.expires_at, coupon.redeem_by]),
    active: true,
  };
}

/** ID do coupon de um promotion code, mesmo quando não expandido. */
export function promotionCouponId(promotionCode: Stripe.PromotionCode): string | null {
  const coupon = promotionCode.promotion?.coupon;
  if (!coupon) return null;
  return typeof coupon === "string" ? coupon : coupon.id;
}

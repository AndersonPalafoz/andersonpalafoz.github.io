import type Stripe from "stripe";

/**
 * Cupons privados do Stripe: regras puras de validação.
 *
 * Os códigos são privados: o site nunca divulga nem aceita código por API
 * própria (sem oráculo de existência). O cliente digita o código somente na
 * página do Stripe (`allow_promotion_codes`), e o webhook só cumpre a compra
 * se o desconto aplicado corresponder a um cupom local ativo, com os mesmos
 * percentual/valor, e se subtotal/desconto/total recalculados baterem.
 */

export type CouponDiscount =
  | { kind: "percent"; percentOff: number }
  | { kind: "amount"; amountOffCents: number };

export interface LocalCouponSnapshot {
  code: string;
  stripeCouponId: string;
  percentOff: string | number | null;
  amountOff: string | number | null;
  currency: string;
  active: boolean;
  redeemBy: Date | null;
}

export interface StripeCouponSnapshot {
  id: string;
  percent_off: number | null;
  amount_off: number | null;
  currency: string | null;
}

export interface StripePromotionCodeSnapshot {
  id: string;
  code: string;
  expires_at: number | null;
  promotion: { type: string; coupon: string | { id: string } | null };
}

function toFiniteNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Desconto definido no registro local, ou null se o registro é inválido. */
export function localCouponDiscount(local: LocalCouponSnapshot): CouponDiscount | null {
  const percentOff = toFiniteNumber(local.percentOff);
  const amountOff = toFiniteNumber(local.amountOff);
  if ((percentOff === null) === (amountOff === null)) return null;
  if (percentOff !== null) {
    if (percentOff <= 0 || percentOff > 100) return null;
    return { kind: "percent", percentOff };
  }
  if (amountOff === null || !Number.isInteger(amountOff) || amountOff <= 0) return null;
  return { kind: "amount", amountOffCents: amountOff };
}

/**
 * Desconto esperado em centavos para um subtotal. Percentual arredonda para
 * o centavo mais próximo; valor fixo nunca passa do subtotal (total zero).
 * Retorna null para entradas inválidas.
 */
export function expectedDiscountCents(subtotalCents: number, discount: CouponDiscount): number | null {
  if (!Number.isInteger(subtotalCents) || subtotalCents <= 0) return null;
  if (discount.kind === "percent") {
    if (!Number.isFinite(discount.percentOff) || discount.percentOff <= 0 || discount.percentOff > 100) return null;
    return Math.min(subtotalCents, Math.round((subtotalCents * discount.percentOff) / 100));
  }
  if (!Number.isInteger(discount.amountOffCents) || discount.amountOffCents <= 0) return null;
  return Math.min(subtotalCents, discount.amountOffCents);
}

export type CheckoutTotalsValidation =
  | { ok: true; expectedDiscountCents: number }
  | { ok: false; reason: string };

/**
 * Recalcula subtotal/desconto/total de uma sessão e recusa divergência.
 * `discount` é o desconto do cupom local validado (null = sem cupom: qualquer
 * desconto aplicado é estranho). No percentual tolera-se 1 centavo de
 * arredondamento do Stripe; o total precisa fechar exatamente com o desconto
 * efetivamente aplicado (`subtotal - desconto = total`).
 */
export function validateCheckoutTotals(input: {
  expectedSubtotalCents: number;
  amountSubtotal: number | null | undefined;
  amountDiscount: number | null | undefined;
  amountTotal: number | null | undefined;
  discount: CouponDiscount | null;
  discountCount: number;
}): CheckoutTotalsValidation {
  const { expectedSubtotalCents, amountSubtotal, amountDiscount, amountTotal, discount, discountCount } = input;
  if (
    !Number.isInteger(expectedSubtotalCents) || expectedSubtotalCents <= 0 ||
    !Number.isInteger(amountSubtotal) || (amountSubtotal as number) < 0 ||
    !Number.isInteger(amountDiscount) || (amountDiscount as number) < 0 ||
    !Number.isInteger(amountTotal) || (amountTotal as number) < 0 ||
    !Number.isInteger(discountCount) || discountCount < 0
  ) {
    return { ok: false, reason: "invalid_amounts" };
  }
  if (discountCount > 1) return { ok: false, reason: "multiple_discounts" };
  if (amountSubtotal !== expectedSubtotalCents) return { ok: false, reason: "subtotal_mismatch" };

  if (!discount) {
    if (discountCount !== 0 || amountDiscount !== 0) return { ok: false, reason: "unexpected_discount" };
    if (amountTotal !== amountSubtotal) return { ok: false, reason: "total_mismatch" };
    return { ok: true, expectedDiscountCents: 0 };
  }

  if (discountCount !== 1) return { ok: false, reason: "discount_count_mismatch" };
  const expected = expectedDiscountCents(expectedSubtotalCents, discount);
  if (expected === null) return { ok: false, reason: "invalid_discount" };
  const tolerance = discount.kind === "percent" ? 1 : 0;
  if (Math.abs((amountDiscount as number) - expected) > tolerance) {
    return { ok: false, reason: "discount_mismatch" };
  }
  if ((amountSubtotal as number) - (amountDiscount as number) !== amountTotal) {
    return { ok: false, reason: "total_mismatch" };
  }
  return { ok: true, expectedDiscountCents: expected };
}

/**
 * Sessão liquidada para cumprimento: paga, ou sem pagamento devido com total
 * zero (cupom de 100% — o Stripe marca `no_payment_required`, não `paid`).
 * `no_payment_required` com total positivo nunca libera.
 */
export function isSettledPaymentStatus(
  paymentStatus: string | null | undefined,
  amountTotal: number | null | undefined,
): boolean {
  if (!Number.isInteger(amountTotal) || (amountTotal as number) < 0) return false;
  if (paymentStatus === "paid") return true;
  return paymentStatus === "no_payment_required" && amountTotal === 0;
}

export type LocalCouponValidation =
  | { ok: true; discount: CouponDiscount }
  | { ok: false; reason: string };

/**
 * O cupom aplicado precisa ser exatamente o cupom local: mesmo ID no Stripe,
 * ativo no banco, não expirado quando a sessão foi criada e com
 * percentual/valor e moeda idênticos aos do registro local. Cupom criado
 * direto no Stripe (estranho) ou adulterado é recusado.
 *
 * Não exige `valid` do cupom no Stripe: ao atingir o limite global de
 * resgates o Stripe marca o cupom como inválido, e o resgate que atingiu o
 * limite continua legítimo.
 */
export function validateLocalCoupon(input: {
  local: LocalCouponSnapshot;
  stripeCoupon: StripeCouponSnapshot;
  promotionCode?: StripePromotionCodeSnapshot | null;
  sessionCreatedAtSeconds: number;
}): LocalCouponValidation {
  const { local, stripeCoupon, promotionCode, sessionCreatedAtSeconds } = input;
  if (!local.active) return { ok: false, reason: "local_inactive" };
  if (local.currency.toLowerCase() !== "brl") return { ok: false, reason: "local_currency_mismatch" };
  if (stripeCoupon.id !== local.stripeCouponId) return { ok: false, reason: "stripe_coupon_mismatch" };
  if (
    local.redeemBy !== null &&
    (!Number.isFinite(local.redeemBy.getTime()) || local.redeemBy.getTime() <= sessionCreatedAtSeconds * 1000)
  ) {
    return { ok: false, reason: "expired_at_session_creation" };
  }

  const discount = localCouponDiscount(local);
  if (!discount) return { ok: false, reason: "invalid_local_discount" };

  if (discount.kind === "percent") {
    if (stripeCoupon.amount_off !== null) return { ok: false, reason: "discount_kind_mismatch" };
    if (stripeCoupon.percent_off === null || Math.abs(stripeCoupon.percent_off - discount.percentOff) > 1e-9) {
      return { ok: false, reason: "percent_mismatch" };
    }
    if (stripeCoupon.currency !== null && stripeCoupon.currency.toLowerCase() !== "brl") {
      return { ok: false, reason: "stripe_currency_mismatch" };
    }
  } else {
    if (stripeCoupon.percent_off !== null) return { ok: false, reason: "discount_kind_mismatch" };
    if (stripeCoupon.amount_off !== discount.amountOffCents) return { ok: false, reason: "amount_mismatch" };
    if ((stripeCoupon.currency || "").toLowerCase() !== "brl") {
      return { ok: false, reason: "stripe_currency_mismatch" };
    }
  }

  if (promotionCode) {
    const promotionCouponId =
      typeof promotionCode.promotion.coupon === "string"
        ? promotionCode.promotion.coupon
        : promotionCode.promotion.coupon?.id ?? null;
    if (promotionCode.promotion.type !== "coupon" || promotionCouponId !== local.stripeCouponId) {
      return { ok: false, reason: "promotion_coupon_mismatch" };
    }
    if (promotionCode.code.toUpperCase() !== local.code.toUpperCase()) {
      return { ok: false, reason: "promotion_code_mismatch" };
    }
    if (promotionCode.expires_at !== null && promotionCode.expires_at <= sessionCreatedAtSeconds) {
      return { ok: false, reason: "promotion_expired_at_session_creation" };
    }
  }

  return { ok: true, discount };
}

export interface ResolvedSessionDiscount {
  couponId: string;
  promotionCodeId: string | null;
  promotionCode: Stripe.PromotionCode | null;
}

type PromotionCodeRetriever = {
  promotionCodes: {
    retrieve: (id: string) => Promise<Stripe.PromotionCode>;
  };
};

function couponIdOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

/**
 * IDs de cupom visíveis sem chamada à API: desconto direto e `promotion_code`
 * já expandido. `promotion_code` como string só resolve via
 * `resolveSessionDiscounts` — nunca assumir que a sessão não tem cupom.
 */
export function getSessionCouponIds(session: Pick<Stripe.Checkout.Session, "discounts">): string[] {
  const ids: string[] = [];
  for (const discount of session.discounts ?? []) {
    const direct = couponIdOf(discount.coupon);
    if (direct) ids.push(direct);
    const promotionCode = discount.promotion_code;
    if (promotionCode && typeof promotionCode !== "string") {
      const fromPromotion = couponIdOf(promotionCode.promotion?.coupon);
      if (fromPromotion && fromPromotion !== direct) ids.push(fromPromotion);
    }
  }
  return ids;
}

/**
 * Resolve cada desconto da sessão para o cupom subjacente, buscando o
 * Promotion Code no Stripe quando a sessão só traz o ID dele. Lança erro se
 * um desconto não resolver ou se cupom direto e promotion code divergirem —
 * o chamador recusa o cumprimento em vez de ignorar o desconto.
 */
export async function resolveSessionDiscounts(
  stripe: PromotionCodeRetriever,
  session: Pick<Stripe.Checkout.Session, "discounts">,
): Promise<ResolvedSessionDiscount[]> {
  const resolved: ResolvedSessionDiscount[] = [];
  for (const discount of session.discounts ?? []) {
    const directCouponId = couponIdOf(discount.coupon);
    let promotionCode: Stripe.PromotionCode | null = null;
    let promotionCodeId: string | null = null;
    if (discount.promotion_code) {
      if (typeof discount.promotion_code === "string") {
        promotionCodeId = discount.promotion_code;
        promotionCode = await stripe.promotionCodes.retrieve(promotionCodeId);
      } else {
        promotionCode = discount.promotion_code;
        promotionCodeId = promotionCode.id;
      }
    }
    const promotionCouponId = promotionCode ? couponIdOf(promotionCode.promotion?.coupon) : null;
    if (directCouponId && promotionCouponId && directCouponId !== promotionCouponId) {
      throw new Error("Cupom direto e promotion code da sessão divergem.");
    }
    const couponId = directCouponId ?? promotionCouponId;
    if (!couponId) throw new Error("Desconto da sessão sem cupom resolvível.");
    resolved.push({ couponId, promotionCodeId, promotionCode });
  }
  return resolved;
}

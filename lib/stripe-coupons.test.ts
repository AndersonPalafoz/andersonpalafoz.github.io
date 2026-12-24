import { describe, expect, it, vi } from "vitest";
import {
  expectedDiscountCents,
  getSessionCouponIds,
  isSettledPaymentStatus,
  resolveSessionDiscounts,
  validateCheckoutTotals,
  validateLocalCoupon,
  type LocalCouponSnapshot,
} from "./stripe-coupons";

const sessionCreated = Math.floor(new Date("2026-12-24T12:00:00Z").getTime() / 1000);

function localCoupon(overrides: Partial<LocalCouponSnapshot> = {}): LocalCouponSnapshot {
  return {
    code: "CODIGO-PRIVADO",
    stripeCouponId: "coupon_local",
    percentOff: "10",
    amountOff: null,
    currency: "brl",
    active: true,
    redeemBy: null,
    ...overrides,
  };
}

describe("expectedDiscountCents", () => {
  it("calcula percentual com arredondamento para o centavo", () => {
    expect(expectedDiscountCents(10000, { kind: "percent", percentOff: 10 })).toBe(1000);
    expect(expectedDiscountCents(1999, { kind: "percent", percentOff: 10 })).toBe(200);
    expect(expectedDiscountCents(7500, { kind: "percent", percentOff: 100 })).toBe(7500);
    expect(expectedDiscountCents(7500, { kind: "percent", percentOff: 12.5 })).toBe(938);
  });

  it("limita valor fixo ao subtotal e recusa entradas inválidas", () => {
    expect(expectedDiscountCents(5000, { kind: "amount", amountOffCents: 1500 })).toBe(1500);
    expect(expectedDiscountCents(5000, { kind: "amount", amountOffCents: 9000 })).toBe(5000);
    expect(expectedDiscountCents(0, { kind: "percent", percentOff: 10 })).toBeNull();
    expect(expectedDiscountCents(5000, { kind: "percent", percentOff: 101 })).toBeNull();
    expect(expectedDiscountCents(5000, { kind: "amount", amountOffCents: 10.5 })).toBeNull();
  });
});

describe("validateCheckoutTotals", () => {
  const percent10 = { kind: "percent", percentOff: 10 } as const;

  it("aceita compra sem cupom com total igual ao subtotal esperado", () => {
    expect(validateCheckoutTotals({
      expectedSubtotalCents: 10000, amountSubtotal: 10000, amountDiscount: 0, amountTotal: 10000,
      discount: null, discountCount: 0,
    })).toEqual({ ok: true, expectedDiscountCents: 0 });
  });

  it("recusa desconto estranho quando nenhum cupom local foi validado", () => {
    expect(validateCheckoutTotals({
      expectedSubtotalCents: 10000, amountSubtotal: 10000, amountDiscount: 1000, amountTotal: 9000,
      discount: null, discountCount: 1,
    })).toMatchObject({ ok: false, reason: "unexpected_discount" });
  });

  it("aceita percentual e valor fixo recalculados, inclusive 100% com total zero", () => {
    expect(validateCheckoutTotals({
      expectedSubtotalCents: 10000, amountSubtotal: 10000, amountDiscount: 1000, amountTotal: 9000,
      discount: percent10, discountCount: 1,
    }).ok).toBe(true);
    expect(validateCheckoutTotals({
      expectedSubtotalCents: 10000, amountSubtotal: 10000, amountDiscount: 10000, amountTotal: 0,
      discount: { kind: "percent", percentOff: 100 }, discountCount: 1,
    }).ok).toBe(true);
    expect(validateCheckoutTotals({
      expectedSubtotalCents: 5000, amountSubtotal: 5000, amountDiscount: 5000, amountTotal: 0,
      discount: { kind: "amount", amountOffCents: 9000 }, discountCount: 1,
    }).ok).toBe(true);
  });

  it("recusa subtotal, desconto ou total divergentes e múltiplos descontos", () => {
    expect(validateCheckoutTotals({
      expectedSubtotalCents: 10000, amountSubtotal: 9000, amountDiscount: 900, amountTotal: 8100,
      discount: percent10, discountCount: 1,
    })).toMatchObject({ ok: false, reason: "subtotal_mismatch" });
    expect(validateCheckoutTotals({
      expectedSubtotalCents: 10000, amountSubtotal: 10000, amountDiscount: 5000, amountTotal: 5000,
      discount: percent10, discountCount: 1,
    })).toMatchObject({ ok: false, reason: "discount_mismatch" });
    expect(validateCheckoutTotals({
      expectedSubtotalCents: 10000, amountSubtotal: 10000, amountDiscount: 1000, amountTotal: 8000,
      discount: percent10, discountCount: 1,
    })).toMatchObject({ ok: false, reason: "total_mismatch" });
    expect(validateCheckoutTotals({
      expectedSubtotalCents: 10000, amountSubtotal: 10000, amountDiscount: 1000, amountTotal: 9000,
      discount: percent10, discountCount: 2,
    })).toMatchObject({ ok: false, reason: "multiple_discounts" });
    expect(validateCheckoutTotals({
      expectedSubtotalCents: 10000, amountSubtotal: null, amountDiscount: 0, amountTotal: 10000,
      discount: null, discountCount: 0,
    })).toMatchObject({ ok: false, reason: "invalid_amounts" });
  });
});

describe("isSettledPaymentStatus", () => {
  it("aceita pago e 100% sem pagamento devido com total zero", () => {
    expect(isSettledPaymentStatus("paid", 9000)).toBe(true);
    expect(isSettledPaymentStatus("no_payment_required", 0)).toBe(true);
  });

  it("recusa sem pagamento devido com total positivo e estados abertos", () => {
    expect(isSettledPaymentStatus("no_payment_required", 9000)).toBe(false);
    expect(isSettledPaymentStatus("unpaid", 0)).toBe(false);
    expect(isSettledPaymentStatus(null, 0)).toBe(false);
  });
});

describe("validateLocalCoupon", () => {
  const stripePercent = { id: "coupon_local", percent_off: 10, amount_off: null, currency: null };

  it("aceita cupom local ativo idêntico ao do Stripe", () => {
    expect(validateLocalCoupon({
      local: localCoupon(), stripeCoupon: stripePercent, sessionCreatedAtSeconds: sessionCreated,
    })).toEqual({ ok: true, discount: { kind: "percent", percentOff: 10 } });
  });

  it("recusa cupom estranho, inativo, expirado na criação e percentual divergente", () => {
    expect(validateLocalCoupon({
      local: localCoupon(), stripeCoupon: { ...stripePercent, id: "coupon_estranho" },
      sessionCreatedAtSeconds: sessionCreated,
    })).toMatchObject({ ok: false, reason: "stripe_coupon_mismatch" });
    expect(validateLocalCoupon({
      local: localCoupon({ active: false }), stripeCoupon: stripePercent,
      sessionCreatedAtSeconds: sessionCreated,
    })).toMatchObject({ ok: false, reason: "local_inactive" });
    expect(validateLocalCoupon({
      local: localCoupon({ redeemBy: new Date((sessionCreated - 60) * 1000) }), stripeCoupon: stripePercent,
      sessionCreatedAtSeconds: sessionCreated,
    })).toMatchObject({ ok: false, reason: "expired_at_session_creation" });
    expect(validateLocalCoupon({
      local: localCoupon(), stripeCoupon: { ...stripePercent, percent_off: 90 },
      sessionCreatedAtSeconds: sessionCreated,
    })).toMatchObject({ ok: false, reason: "percent_mismatch" });
  });

  it("aceita expiração posterior à criação da sessão", () => {
    expect(validateLocalCoupon({
      local: localCoupon({ redeemBy: new Date((sessionCreated + 3600) * 1000) }),
      stripeCoupon: stripePercent, sessionCreatedAtSeconds: sessionCreated,
    }).ok).toBe(true);
  });

  it("confere valor fixo, moeda e o promotion code correspondente", () => {
    const local = localCoupon({ percentOff: null, amountOff: "1500" });
    const stripeCoupon = { id: "coupon_local", percent_off: null, amount_off: 1500, currency: "brl" };
    const promotionCode = {
      id: "promo_1", code: "codigo-privado", expires_at: null,
      promotion: { type: "coupon", coupon: "coupon_local" },
    };
    expect(validateLocalCoupon({
      local, stripeCoupon, promotionCode, sessionCreatedAtSeconds: sessionCreated,
    })).toEqual({ ok: true, discount: { kind: "amount", amountOffCents: 1500 } });
    expect(validateLocalCoupon({
      local, stripeCoupon: { ...stripeCoupon, amount_off: 15000 }, promotionCode,
      sessionCreatedAtSeconds: sessionCreated,
    })).toMatchObject({ ok: false, reason: "amount_mismatch" });
    expect(validateLocalCoupon({
      local, stripeCoupon, promotionCode: { ...promotionCode, code: "OUTRO" },
      sessionCreatedAtSeconds: sessionCreated,
    })).toMatchObject({ ok: false, reason: "promotion_code_mismatch" });
  });
});

describe("resolução de promotion_code para cupom", () => {
  it("extrai o cupom de promotion_code expandido sem chamada à API", () => {
    const session = {
      discounts: [{
        coupon: null,
        promotion_code: { id: "promo_1", promotion: { type: "coupon", coupon: "coupon_local" } },
      }],
    } as never;
    expect(getSessionCouponIds(session)).toEqual(["coupon_local"]);
  });

  it("busca o promotion code no Stripe quando a sessão só traz o ID", async () => {
    const retrieve = vi.fn(async () => ({
      id: "promo_1", code: "CODIGO-PRIVADO", expires_at: null,
      promotion: { type: "coupon", coupon: "coupon_local" },
    }));
    const session = { discounts: [{ coupon: null, promotion_code: "promo_1" }] } as never;
    const resolved = await resolveSessionDiscounts({ promotionCodes: { retrieve } } as never, session);
    expect(retrieve).toHaveBeenCalledWith("promo_1");
    expect(resolved).toMatchObject([{ couponId: "coupon_local", promotionCodeId: "promo_1" }]);
  });

  it("recusa desconto sem cupom resolvível e divergência entre cupom e promotion code", async () => {
    const stripe = { promotionCodes: { retrieve: vi.fn() } } as never;
    await expect(resolveSessionDiscounts(stripe, {
      discounts: [{ coupon: null, promotion_code: null }],
    } as never)).rejects.toThrow();
    await expect(resolveSessionDiscounts(stripe, {
      discounts: [{
        coupon: "coupon_a",
        promotion_code: { id: "promo_1", promotion: { type: "coupon", coupon: "coupon_b" } },
      }],
    } as never)).rejects.toThrow();
  });
});

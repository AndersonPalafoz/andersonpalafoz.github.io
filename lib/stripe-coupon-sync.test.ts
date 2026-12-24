import { describe, expect, it } from "vitest";
import { mapPromotionCodeToLocalCoupon } from "./stripe-coupon-sync";

const base = {
  id: "promo_1",
  active: true,
  code: "codigo-longo-privado",
  max_redemptions: null,
  expires_at: null,
  promotion: {
    type: "coupon",
    coupon: {
      id: "cup_opaco",
      duration: "once",
      valid: true,
      percent_off: 30,
      amount_off: null,
      currency: null,
      max_redemptions: 100,
      redeem_by: null,
    },
  },
};

describe("mapPromotionCodeToLocalCoupon", () => {
  it("importa cupom percentual do painel com limite do coupon", () => {
    expect(mapPromotionCodeToLocalCoupon(base as never)).toEqual({
      code: "CODIGO-LONGO-PRIVADO",
      stripeCouponId: "cup_opaco",
      percentOff: "30",
      amountOff: null,
      currency: "brl",
      maxRedemptions: 100,
      redeemBy: null,
      active: true,
    });
  });

  it("usa o menor limite e a menor validade entre promotion code e coupon", () => {
    const mapped = mapPromotionCodeToLocalCoupon({
      ...base,
      max_redemptions: 5,
      expires_at: 1_800_000_000,
      promotion: { ...base.promotion, coupon: { ...base.promotion.coupon, redeem_by: 1_900_000_000 } },
    } as never);
    expect(mapped?.maxRedemptions).toBe(5);
    expect(mapped?.redeemBy?.getTime()).toBe(1_800_000_000_000);
  });

  it("recusa duração repetida, moeda estrangeira, inativo e coupon não expandido", () => {
    expect(mapPromotionCodeToLocalCoupon({ ...base, active: false } as never)).toBeNull();
    expect(mapPromotionCodeToLocalCoupon({
      ...base,
      promotion: { type: "coupon", coupon: "cup_opaco" },
    } as never)).toBeNull();
    expect(mapPromotionCodeToLocalCoupon({
      ...base,
      promotion: { ...base.promotion, coupon: { ...base.promotion.coupon, duration: "forever" } },
    } as never)).toBeNull();
    expect(mapPromotionCodeToLocalCoupon({
      ...base,
      promotion: { ...base.promotion, coupon: { ...base.promotion.coupon, percent_off: null, amount_off: 1000, currency: "usd" } },
    } as never)).toBeNull();
    expect(mapPromotionCodeToLocalCoupon({
      ...base,
      promotion: { ...base.promotion, coupon: { ...base.promotion.coupon, valid: false } },
    } as never)).toBeNull();
  });
});

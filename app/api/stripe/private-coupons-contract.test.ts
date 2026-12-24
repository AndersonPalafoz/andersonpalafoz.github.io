import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("cupons privados do Stripe", () => {
  it("checkout sempre permite digitar o código no Stripe e nunca aceita código por API própria", () => {
    const checkout = source("app/api/stripe/checkout/route.ts");
    expect(checkout.match(/allow_promotion_codes: true/g)).toHaveLength(2);
    expect(checkout).not.toContain("couponCode");
    expect(checkout).not.toContain("discounts:");
    expect(checkout).not.toContain("allow_promotion_codes: false");
    // Subtotal esperado gravado para o webhook recalcular os totais.
    expect(checkout.match(/expected_subtotal_cents: String\(subtotalCents\)/g)).toHaveLength(2);
    expect(checkout.match(/expected_currency: "brl"/g)).toHaveLength(2);
  });

  it("webhook resolve promotion_code, exige cupom local e recalcula os totais antes de cumprir", () => {
    const webhook = source("app/api/stripe/webhook/route.ts");
    expect(webhook).toContain("isSettledPaymentStatus(eventSession.payment_status, eventSession.amount_total)");
    expect(webhook).toContain("resolveSessionDiscounts(stripe, session)");
    expect(webhook).toContain("eq(coupons.stripeCouponId, resolved.couponId)");
    expect(webhook).toContain("validateLocalCoupon({");
    expect(webhook).toContain("validateCheckoutTotals({");
    expect(webhook).toContain("STRIPE_COUPON_INVALID");
    expect(webhook).toContain("STRIPE_COUPON_LIMIT_EXCEEDED");
    expect(webhook).not.toContain("hasValidatedFullDiscount");
    // Validação de cupom/totais vem antes de qualquer fulfillment.
    expect(webhook.indexOf("validateCheckoutTotals({")).toBeLessThan(webhook.indexOf("fulfillCoursePurchase({"));
    expect(webhook.indexOf("validateCheckoutTotals({")).toBeLessThan(webhook.indexOf("fulfillMaterialPurchase({"));
  });

  it("limite por usuário conta resgates via promotion_code, inclusive cupom integral", () => {
    const stripe = source("lib/stripe.ts");
    expect(stripe).toContain("resolveSessionDiscounts(stripe, session)");
    expect(stripe).toContain("isSettledPaymentStatus(session.payment_status, session.amount_total)");
    expect(stripe).toContain("MAX_COUPON_REDEMPTIONS_PER_USER = 1");
  });

  it("criação admin é atômica: sem id/metadata com o código, sem adoção e com rollback", () => {
    const admin = source("app/api/admin/coupons/route.ts");
    expect(admin).not.toContain("id: code");
    expect(admin).not.toContain("metadata: { created_by: String(user.id), code }");
    expect(admin).not.toContain("promotionCodes.list");
    expect(admin).toContain("expires_at: redeemBy");
    // Rollback dos registros parciais no Stripe.
    expect(admin).toContain("stripe.promotionCodes.update(stripePromotionCodeId, { active: false })");
    expect(admin).toContain("stripe.coupons.del(stripeCouponId)");
    // 201 só depois de Coupon + Promotion Code + registro local.
    expect(admin.indexOf("stripe.coupons.create({")).toBeLessThan(admin.indexOf("stripe.promotionCodes.create({"));
    expect(admin.indexOf("stripe.promotionCodes.create({")).toBeLessThan(admin.indexOf("db.insert(coupons)"));
    expect(admin.indexOf("db.insert(coupons)")).toBeLessThan(admin.indexOf("status: 201"));
  });

  it("não divulga código de exemplo e a página de sucesso aceita cupom de 100%", () => {
    const adminPage = source("app/admin/cupons/page.tsx");
    expect(adminPage).toContain('placeholder="Código privado"');
    expect(adminPage).not.toMatch(/placeholder="EX:/);

    const success = source("app/pagamento/sucesso/page.tsx");
    expect(success).toContain('payload?.session?.paymentStatus === "no_payment_required" && payload?.session?.amountTotal === 0');
  });
});

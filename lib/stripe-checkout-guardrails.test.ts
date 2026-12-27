import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  checkoutAttempt,
  checkoutIdempotencyKey,
  paidPriceMatches,
  validateCartShape,
  CHECKOUT_SESSION_TTL_SECONDS,
} from "./stripe-checkout-guardrails";

const item = { kind: "course" as const, id: 7, offerId: null, priceId: "price_1", unitAmountCents: 45000 };

describe("checkout: idempotência e expiração (Lote 3)", () => {
  it("mesma janela, mesmos itens: mesma chave e mesmo expires_at (clique duplo/retry)", () => {
    const a = checkoutAttempt(new Date("2026-12-26T12:03:00.000Z"));
    const b = checkoutAttempt(new Date("2026-12-26T12:09:59.000Z"));
    expect(a.windowStartMs).toBe(b.windowStartMs);
    expect(a.expiresAtSeconds).toBe(b.expiresAtSeconds);
    expect(
      checkoutIdempotencyKey({ userId: 1, items: [item], subtotalCents: 45000, attempt: a }),
    ).toBe(checkoutIdempotencyKey({ userId: 1, items: [item], subtotalCents: 45000, attempt: b }));
  });

  it("janela seguinte, outro usuário, outro item ou preço rotacionado: chave nova", () => {
    const attempt = checkoutAttempt(new Date("2026-12-26T12:03:00.000Z"));
    const base = checkoutIdempotencyKey({ userId: 1, items: [item], subtotalCents: 45000, attempt });
    const later = checkoutAttempt(new Date("2026-12-26T12:10:00.000Z"));
    expect(checkoutIdempotencyKey({ userId: 1, items: [item], subtotalCents: 45000, attempt: later })).not.toBe(base);
    expect(checkoutIdempotencyKey({ userId: 2, items: [item], subtotalCents: 45000, attempt })).not.toBe(base);
    expect(
      checkoutIdempotencyKey({
        userId: 1,
        items: [{ ...item, priceId: "price_2", unitAmountCents: 50000 }],
        subtotalCents: 50000,
        attempt,
      }),
    ).not.toBe(base);
  });

  it("expiração curta compatível com Pix: entre 30 min (mínimo Stripe) e 2h", () => {
    const now = new Date("2026-12-26T12:09:59.000Z");
    const attempt = checkoutAttempt(now);
    const remaining = attempt.expiresAtSeconds - Math.floor(now.getTime() / 1000);
    expect(remaining).toBeGreaterThanOrEqual(30 * 60);
    expect(remaining).toBeLessThanOrEqual(CHECKOUT_SESSION_TTL_SECONDS);
  });
});

describe("carrinho: mesma validação da compra individual (Lote 3)", () => {
  it("recusa acima de 20 itens em vez de truncar", () => {
    const items = Array.from({ length: 21 }, (_, i) => ({ kind: "material", id: i + 1 }));
    const result = validateCartShape(items);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("no máximo 20");
  });

  it("recusa mesmo curso duas vezes, mesmo com ofertas diferentes", () => {
    const result = validateCartShape([
      { kind: "course", id: 7, offerId: 1 },
      { kind: "course", id: 7, offerId: 2 },
    ]);
    expect(result.ok).toBe(false);
  });

  it("recusa item malformado e material com oferta", () => {
    expect(validateCartShape([{ kind: "course", id: 0 }]).ok).toBe(false);
    expect(validateCartShape([{ kind: "material", id: 3, offerId: 9 }]).ok).toBe(false);
    expect(validateCartShape([]).ok).toBe(false);
  });

  it("aceita carrinho válido e normaliza oferta", () => {
    expect(
      validateCartShape([
        { kind: "course", id: 7, offerId: 9 },
        { kind: "material", id: 3 },
      ]),
    ).toEqual({
      ok: true,
      items: [
        { kind: "course", id: 7, offerId: 9 },
        { kind: "material", id: 3, offerId: null },
      ],
    });
  });
});

describe("webhook: preço pago por snapshot (Lote 3)", () => {
  it("aceita priceId atual ou snapshot; recusa divergência dos dois", () => {
    expect(paidPriceMatches({
      lineItemPriceId: "price_atual", lineItemUnitAmountCents: 50000,
      currentStripePriceId: "price_atual", snapshotUnitAmountCents: 45000,
    })).toBe(true);
    // Rotação de preço entre checkout e webhook: snapshot honra o pago.
    expect(paidPriceMatches({
      lineItemPriceId: "price_antigo", lineItemUnitAmountCents: 45000,
      currentStripePriceId: "price_atual", snapshotUnitAmountCents: 45000,
    })).toBe(true);
    expect(paidPriceMatches({
      lineItemPriceId: "price_antigo", lineItemUnitAmountCents: 100,
      currentStripePriceId: "price_atual", snapshotUnitAmountCents: 45000,
    })).toBe(false);
    expect(paidPriceMatches({
      lineItemPriceId: "price_antigo", lineItemUnitAmountCents: 45000,
      currentStripePriceId: null, snapshotUnitAmountCents: null,
    })).toBe(false);
  });
});

describe("contratos do Lote 3 no código", () => {
  const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

  it("checkout usa Customer estável, idempotência e expiração nas 3 criações", () => {
    const route = read("app/api/stripe/checkout/route.ts");
    expect(route).not.toContain("customer_creation");
    expect(route.match(/ensureStripeCustomer\(stripe, user\)/g)).toHaveLength(3);
    expect(route.match(/customer: stripeCustomerId/g)).toHaveLength(3);
    expect(route.match(/expires_at: attempt\.expiresAtSeconds/g)).toHaveLength(3);
    expect(route.match(/idempotencyKey: checkoutIdempotencyKey/g)).toHaveLength(3);
    // Carrinho: mesma recusa de material sem arquivo e preço confirmado.
    expect(route).toContain("validateCartShape(body.items)");
    expect(route).toContain("body.expectedSubtotalCents");
    expect(route.match(/if \(!material\.fileUrl\)/g)).toHaveLength(2);
  });

  it("Customer estável persiste em users.stripeCustomerId sem sobrescrever", () => {
    const customer = read("lib/stripe-customer.ts");
    expect(customer).toContain("linkStripeCustomer");
    expect(customer).toContain("isNull(users.stripeCustomerId)");
    expect(customer).toContain("idempotencyKey: `customer-user-${user.id}");
  });

  it("webhook: idempotência de evento, trava local de cupom e fila manual sem 422", () => {
    const webhook = read("app/api/stripe/webhook/route.ts");
    expect(webhook).toContain("claimStripeWebhookEvent");
    expect(webhook).toContain("claimCouponRedemption");
    expect(webhook).toContain("manualReview");
    expect(webhook).toContain("stripe_manual_review");
    expect(webhook).not.toContain(", 422)");
    expect(webhook).toContain("paidPriceMatches");
    expect(webhook).toContain("linkStripeCustomer(userId, stripeCustomerId)");
  });

  it("migração 0105 é aditiva e cria as travas únicas", () => {
    const sql = read("drizzle/migrations/0106_checkout_cupons_webhook.sql");
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "coupon_redemptions"');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "stripe_webhook_events"');
    expect(sql).toContain('"coupon_redemptions_coupon_user_unique_idx"');
    expect(sql).not.toMatch(/DROP TABLE|DROP COLUMN|DELETE FROM|TRUNCATE/i);
  });
});

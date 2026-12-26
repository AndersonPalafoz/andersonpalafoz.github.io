import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const checkoutRoutePath = path.join(process.cwd(), "app/api/stripe/checkout/route.ts");
const webhookRoutePath = path.join(process.cwd(), "app/api/stripe/webhook/route.ts");
const dbLibPath = path.join(process.cwd(), "lib/db.ts");

describe("Stripe checkout and fulfillment for course types 1 and 2", () => {
  it("rejects free courses on paid checkout route", () => {
    const source = fs.readFileSync(checkoutRoutePath, "utf8");
    expect(source).toContain("if (isCourseFree(course)) return NextResponse.json({ error: \"Este curso é gratuito.\" }");
  });

  it("validates and transports the optional offer context", () => {
    const source = fs.readFileSync(checkoutRoutePath, "utf8");
    expect(source).toContain("const offerId");
    expect(source).toContain("courseOffers");
    expect(source).toContain("offer_id");
    expect(source).toContain("Oferta não encontrada ou indisponível.");
  });

  it("handles webhook event and fulfills course purchase with active enrollment", () => {
    const webhookSource = fs.readFileSync(webhookRoutePath, "utf8");
    const dbSource = fs.readFileSync(dbLibPath, "utf8");

    expect(webhookSource).toContain("checkout.session.completed");
    expect(webhookSource).toContain("fulfillCoursePurchase");
    expect(dbSource).toContain("fulfillCoursePurchase");
    expect(dbSource).toContain("coursePurchases");
    expect(dbSource).toContain("enrollments");
  });

  it("fulfills async Pix confirmation through the same paid-session path and never on async failure", () => {
    const webhookSource = fs.readFileSync(webhookRoutePath, "utf8");
    const dbSource = fs.readFileSync(dbLibPath, "utf8");

    // Confirmação assíncrona (Pix) entra no mesmo bloco validado do
    // completed, que exige sessão liquidada (`paid`, ou cupom de 100% como
    // `no_payment_required` com total zero) antes de cumprir.
    expect(webhookSource).toContain("checkout.session.async_payment_succeeded");
    expect(webhookSource).toContain("isSettledPaymentStatus(eventSession.payment_status, eventSession.amount_total)");
    expect(webhookSource).toContain("isSettledPaymentStatus(session.payment_status, session.amount_total)");

    // Falha assíncrona é registrada e respondida sem fulfillment.
    const failedBlock = webhookSource.slice(
      webhookSource.indexOf('event.type === "checkout.session.async_payment_failed"'),
      webhookSource.indexOf('event.type === "checkout.session.completed"'),
    );
    expect(failedBlock).toContain("acesso não concedido");
    expect(failedBlock).not.toContain("fulfillCoursePurchase");
    expect(failedBlock).not.toContain("fulfillMaterialPurchase");

    // Idempotência em reentrega completed + async succeeded da mesma sessão.
    expect(dbSource).toContain("onConflictDoNothing({\n      target: schema.coursePurchases.stripeCheckoutSessionId,");
    expect(dbSource).toContain("alreadyFulfilled");
  });

  it("charges each material at its own registered price and refuses unpriced materials", () => {
    const source = fs.readFileSync(checkoutRoutePath, "utf8");
    expect(source).toContain("ensureMaterialPrice");
    expect(source).toContain("materialPriceInCents");
    expect(source).toContain("ainda não tem preço definido para venda avulsa");
    expect(source).not.toContain("MATERIAL_CHECKOUT_PRICE_CENTS");
  });

  it("fulfills material purchases idempotently and keeps course materials included", () => {
    const webhookSource = fs.readFileSync(webhookRoutePath, "utf8");
    const dbSource = fs.readFileSync(dbLibPath, "utf8");
    expect(webhookSource).toContain("fulfillMaterialPurchase");
    expect(dbSource).toContain("fulfillMaterialPurchase");
    expect(dbSource).toContain("manualAccessGrants");
  });
});

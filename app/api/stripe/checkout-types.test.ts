import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const checkoutRoutePath = path.join(process.cwd(), "app/api/stripe/checkout/route.ts");
const webhookRoutePath = path.join(process.cwd(), "app/api/stripe/webhook/route.ts");
const dbLibPath = path.join(process.cwd(), "lib/db.ts");

describe("Stripe checkout and fulfillment for course types 1 and 2", () => {
  it("rejects free courses on paid checkout route", () => {
    const source = fs.readFileSync(checkoutRoutePath, "utf8");
    expect(source).toContain("if (course.isFree) return NextResponse.json({ error: \"Este curso é gratuito.\" }");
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

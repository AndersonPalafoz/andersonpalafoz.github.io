import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const mocks = vi.hoisted(() => ({
  pricesRetrieve: vi.fn(),
  pricesCreate: vi.fn(),
  pricesUpdate: vi.fn(),
  productsCreate: vi.fn(),
  productsUpdate: vi.fn(),
  dbUpdateSet: vi.fn(),
}));

vi.mock("stripe", () => ({
  default: class {
    prices = { retrieve: mocks.pricesRetrieve, create: mocks.pricesCreate, update: mocks.pricesUpdate };
    products = { create: mocks.productsCreate, update: mocks.productsUpdate };
    static errors = { StripeSignatureVerificationError: class extends Error {} };
  },
}));
vi.mock("@/lib/db", () => ({
  db: { update: () => ({ set: (values: unknown) => { mocks.dbUpdateSet(values); return { where: async () => undefined }; } }) },
}));

import { ensureCoursePrice, ensureMaterialPrice } from "./stripe";

beforeEach(() => {
  vi.clearAllMocks();
  process.env.STRIPE_SECRET_KEY = "sk_test_fake";
  mocks.pricesCreate.mockResolvedValue({ id: "price_novo" });
  mocks.pricesUpdate.mockResolvedValue({ id: "price_antigo", active: false });
  mocks.productsCreate.mockResolvedValue({ id: "prod_novo" });
  mocks.productsUpdate.mockResolvedValue({ id: "prod_1" });
});

describe("preço alterado invalida o Price do Stripe", () => {
  it("curso: Price armazenado com valor antigo não é reutilizado; cria novo e arquiva o antigo", async () => {
    mocks.pricesRetrieve.mockResolvedValue({ id: "price_antigo", active: true, currency: "brl", unit_amount: 10000 });
    const priceId = await ensureCoursePrice({
      id: 1, title: "Curso", description: null, level: "A1", price: "150.00",
      stripeProductId: "prod_1", stripePriceId: "price_antigo",
    } as never);
    expect(priceId).toBe("price_novo");
    expect(mocks.pricesCreate).toHaveBeenCalledWith({ product: "prod_1", currency: "brl", unit_amount: 15000 });
    expect(mocks.dbUpdateSet).toHaveBeenCalledWith(expect.objectContaining({ stripePriceId: "price_novo" }));
    expect(mocks.pricesUpdate).toHaveBeenCalledWith("price_antigo", { active: false });
  });

  it("material: Price armazenado batendo com o preço atual é reutilizado", async () => {
    mocks.pricesRetrieve.mockResolvedValue({ id: "price_atual", active: true, currency: "brl", unit_amount: 1990 });
    const priceId = await ensureMaterialPrice({
      id: 2, title: "Workbook", description: null, level: "A1", price: "19.90",
      stripeProductId: "prod_1", stripePriceId: "price_atual",
    } as never);
    expect(priceId).toBe("price_atual");
    expect(mocks.pricesCreate).not.toHaveBeenCalled();
  });

  it("edição de preço zera stripePriceId (curso, material e rota de material)", () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
    expect(read("lib/db.ts")).toContain("invalidateStripePrice ? { stripePriceId: null }");
    expect(read("lib/db.ts")).toContain("allowed.stripePriceId = null");
    expect(read("app/api/admin/materials/[id]/route.ts")).toContain("stripePriceId: null");
  });
});

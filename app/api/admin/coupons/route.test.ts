import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  findFirstCoupon: vi.fn(),
  insertReturning: vi.fn(),
  selectRows: vi.fn(),
  stripe: {
    coupons: { retrieve: vi.fn(), create: vi.fn(), del: vi.fn() },
    promotionCodes: { list: vi.fn(), create: vi.fn(), update: vi.fn() },
  },
}));

vi.mock("@/lib/db", () => ({
  db: {
    query: { coupons: { findFirst: mocks.findFirstCoupon } },
    insert: () => ({ values: () => ({ returning: mocks.insertReturning }) }),
    select: () => ({
      from: () => ({
        where: () => ({
          orderBy: () => ({ limit: () => ({ offset: mocks.selectRows }) }),
        }),
      }),
    }),
  },
}));
vi.mock("@/lib/stripe", () => ({ getStripe: () => mocks.stripe }));
vi.mock("@/lib/superadmin-user", () => ({
  requireSuperAdminUser: async () => ({ id: 1, email: "admin@example.com" }),
}));

import { GET, POST, parseRedeemBy } from "./route";

function postRequest(body: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/admin/coupons", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const createdCoupon = { id: "TESTE10", percent_off: 10, amount_off: null, currency: null, max_redemptions: null, valid: true };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.findFirstCoupon.mockResolvedValue(null);
  mocks.insertReturning.mockResolvedValue([{ id: 7, code: "TESTE10", active: true }]);
  mocks.stripe.coupons.retrieve.mockRejectedValue(new Error("No such coupon"));
  mocks.stripe.coupons.create.mockResolvedValue(createdCoupon);
  mocks.stripe.coupons.del.mockResolvedValue({ deleted: true });
  mocks.stripe.promotionCodes.list.mockResolvedValue({ data: [] });
  mocks.stripe.promotionCodes.create.mockResolvedValue({ id: "promo_1", active: true, promotion: { type: "coupon", coupon: "TESTE10" } });
  mocks.stripe.promotionCodes.update.mockResolvedValue({ id: "promo_1", active: false });
});

describe("cupons admin (F1/F2/F6)", () => {
  it("cria cupom sincronizado só com promotion code digitável do mesmo cupom", async () => {
    const response = await POST(postRequest({ code: "teste10", percentOff: 10 }));
    expect(response.status).toBe(201);
    const payload = await response.json();
    expect(payload.synchronized).toBe(true);
    expect(payload.stripePromotionCodeId).toBe("promo_1");
    expect(mocks.stripe.promotionCodes.create).toHaveBeenCalledWith(
      expect.objectContaining({ code: "TESTE10", promotion: { type: "coupon", coupon: "TESTE10" } }),
    );
  });

  it("não adota promotion code ativo de outro cupom: compensa e recusa", async () => {
    mocks.stripe.promotionCodes.list.mockResolvedValue({
      data: [{ id: "promo_alheio", active: true, promotion: { type: "coupon", coupon: "OUTRO" } }],
    });
    const response = await POST(postRequest({ code: "TESTE10", percentOff: 10 }));
    expect(response.status).toBe(409);
    expect(mocks.stripe.promotionCodes.create).not.toHaveBeenCalled();
    expect(mocks.stripe.coupons.del).toHaveBeenCalledWith("TESTE10");
    expect(mocks.insertReturning).not.toHaveBeenCalled();
  });

  it("falha do promotion code não vira sucesso: compensa o coupon criado", async () => {
    mocks.stripe.promotionCodes.create.mockRejectedValue(new Error("stripe down"));
    const response = await POST(postRequest({ code: "TESTE10", percentOff: 10 }));
    expect(response.status).toBe(502);
    expect(mocks.stripe.coupons.del).toHaveBeenCalledWith("TESTE10");
    expect(mocks.insertReturning).not.toHaveBeenCalled();
  });

  it("falha ao gravar local depois do Stripe compensa promotion code e coupon", async () => {
    mocks.insertReturning.mockRejectedValue(new Error("db down"));
    const response = await POST(postRequest({ code: "TESTE10", percentOff: 10 }));
    expect(response.status).toBe(500);
    expect(mocks.stripe.promotionCodes.update).toHaveBeenCalledWith("promo_1", { active: false });
    expect(mocks.stripe.coupons.del).toHaveBeenCalledWith("TESTE10");
  });

  it("reconcilia órfão de falha parcial: adota coupon igual já existente no Stripe", async () => {
    mocks.stripe.coupons.retrieve.mockResolvedValue(createdCoupon);
    const response = await POST(postRequest({ code: "TESTE10", percentOff: 10 }));
    expect(response.status).toBe(201);
    expect(mocks.stripe.coupons.create).not.toHaveBeenCalled();
    expect(mocks.insertReturning).toHaveBeenCalled();
  });

  it("recusa adotar coupon existente com desconto diferente, sem tocar nele", async () => {
    mocks.stripe.coupons.retrieve.mockResolvedValue({ ...createdCoupon, percent_off: 50 });
    const response = await POST(postRequest({ code: "TESTE10", percentOff: 10 }));
    expect(response.status).toBe(409);
    expect(mocks.stripe.coupons.del).not.toHaveBeenCalled();
    expect(mocks.insertReturning).not.toHaveBeenCalled();
  });

  it("valor fixo fracionário em centavos é recusado antes do Stripe", async () => {
    const response = await POST(postRequest({ code: "TESTE10", amountOff: 50.5 }));
    expect(response.status).toBe(400);
    expect(mocks.stripe.coupons.create).not.toHaveBeenCalled();
  });

  it("paginação: hasMore só quando existe registro além da página", async () => {
    mocks.selectRows.mockResolvedValueOnce(Array.from({ length: 20 }, (_, i) => ({ id: i + 1 })));
    let payload = await (await GET(new NextRequest("http://localhost/api/admin/coupons?page=1&pageSize=20"))).json();
    expect(payload.coupons).toHaveLength(20);
    expect(payload.pagination.hasMore).toBe(false);

    mocks.selectRows.mockResolvedValueOnce(Array.from({ length: 21 }, (_, i) => ({ id: i + 1 })));
    payload = await (await GET(new NextRequest("http://localhost/api/admin/coupons?page=1&pageSize=20"))).json();
    expect(payload.coupons).toHaveLength(20);
    expect(payload.pagination.hasMore).toBe(true);
  });

  it("validade sem fuso é interpretada em America/Bahia, não no servidor", () => {
    expect(parseRedeemBy("2027-01-01T12:00")?.toISOString()).toBe("2027-01-01T15:00:00.000Z");
    expect(parseRedeemBy("2027-01-01T12:00:00.000Z")?.toISOString()).toBe("2027-01-01T12:00:00.000Z");
    expect(parseRedeemBy("")).toBeNull();
  });
});

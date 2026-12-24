import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  localCoupons: [] as Array<Record<string, unknown>>,
  inserted: [] as Array<Record<string, unknown>>,
  updated: [] as Array<Record<string, unknown>>,
  stripe: {
    promotionCodes: { list: vi.fn(), update: vi.fn() },
    coupons: { del: vi.fn() },
  },
  findFirstCoupon: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    query: { coupons: { findFirst: mocks.findFirstCoupon } },
    transaction: async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({
        select: () => ({ from: async () => mocks.localCoupons }),
        insert: () => ({
          values: async (values: Record<string, unknown>) => {
            mocks.inserted.push(values);
            return [values];
          },
        }),
        update: () => ({
          set: (values: Record<string, unknown>) => ({
            where: async () => {
              mocks.updated.push(values);
              return [values];
            },
          }),
        }),
      }),
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: () => ({ returning: async () => [{ ...values, id: 3, stripeCouponId: "cup_local" }] }),
      }),
    }),
  },
}));
vi.mock("@/lib/stripe", () => ({ getStripe: () => mocks.stripe }));
vi.mock("@/lib/superadmin-user", () => ({
  requireSuperAdminUser: async () => ({ id: 1, email: "admin@example.com" }),
}));
vi.mock("@/lib/admin-audit", () => ({
  ADMIN_AUDIT_ACTIONS: { CREATE: "create", SOFT_DELETE: "soft_delete" },
  logAdminActivity: vi.fn(async () => {}),
}));

import { POST } from "./route";
import { DELETE } from "../[id]/route";

const promo = (code: string, couponId: string, percent: number) => ({
  id: `promo_${couponId}`,
  active: true,
  code,
  max_redemptions: null,
  expires_at: null,
  promotion: {
    type: "coupon",
    coupon: {
      id: couponId,
      duration: "once",
      valid: true,
      percent_off: percent,
      amount_off: null,
      currency: null,
      max_redemptions: 100,
      redeem_by: null,
    },
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.localCoupons = [];
  mocks.inserted = [];
  mocks.updated = [];
  mocks.stripe.promotionCodes.list.mockResolvedValue({ data: [], has_more: false });
  mocks.stripe.promotionCodes.update.mockResolvedValue({ active: false });
  mocks.stripe.coupons.del.mockResolvedValue({ deleted: true });
});

describe("sincronização de cupons do Stripe (A2)", () => {
  it("importa cupons do painel sem devolver código digitável", async () => {
    mocks.stripe.promotionCodes.list.mockResolvedValue({
      data: [promo("CODIGO-PRIVADO-A", "cup_a", 10), promo("CODIGO-PRIVADO-B", "cup_b", 70)],
      has_more: false,
    });
    const response = await POST();
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload).toMatchObject({ imported: 2, updated: 0, deactivated: 0, complete: true });
    expect(JSON.stringify(payload)).not.toContain("CODIGO-PRIVADO");
    expect(mocks.inserted).toHaveLength(2);
    expect(mocks.inserted[0]).toMatchObject({ stripeCouponId: "cup_a", percentOff: "10", createdBy: 1 });
  });

  it("atualiza existente e inativa local sem promotion code ativo", async () => {
    mocks.localCoupons = [
      { id: 1, code: "CODIGO-PRIVADO-A", stripeCouponId: "cup_a", active: true },
      { id: 2, code: "ANTIGO", stripeCouponId: "cup_antigo", active: true },
    ];
    mocks.stripe.promotionCodes.list.mockResolvedValue({
      data: [promo("CODIGO-PRIVADO-A", "cup_a", 20)],
      has_more: false,
    });
    const payload = await (await POST()).json();
    expect(payload).toMatchObject({ imported: 0, updated: 1, deactivated: 1 });
    expect(mocks.updated).toContainEqual(expect.objectContaining({ percentOff: "20", active: true }));
    expect(mocks.updated).toContainEqual(expect.objectContaining({ active: false }));
  });

  it("conflito de código não sobrescreve registro local", async () => {
    mocks.localCoupons = [
      { id: 1, code: "CODIGO-PRIVADO-A", stripeCouponId: "cup_outro", active: true },
    ];
    mocks.stripe.promotionCodes.list.mockResolvedValue({
      data: [promo("CODIGO-PRIVADO-A", "cup_a", 10)],
      has_more: false,
    });
    const payload = await (await POST()).json();
    expect(payload).toMatchObject({ imported: 0, conflicts: 1 });
    expect(mocks.inserted).toHaveLength(0);
  });
});

describe("desativar cupom (M4)", () => {
  it("inativa local, desativa promotion codes e deleta coupon", async () => {
    mocks.findFirstCoupon.mockResolvedValue({ id: 3, code: "X", stripeCouponId: "cup_local", active: true });
    mocks.stripe.promotionCodes.list.mockResolvedValue({ data: [{ id: "promo_1" }], has_more: false });
    const response = await DELETE(new Request("http://localhost"), { params: Promise.resolve({ id: "3" }) });
    expect(response.status).toBe(200);
    expect(mocks.stripe.promotionCodes.update).toHaveBeenCalledWith("promo_1", { active: false });
    expect(mocks.stripe.coupons.del).toHaveBeenCalledWith("cup_local");
  });

  it("tolera coupon já deletado no Stripe e conclui", async () => {
    mocks.findFirstCoupon.mockResolvedValue({ id: 3, code: "X", stripeCouponId: "cup_local", active: false });
    mocks.stripe.promotionCodes.list.mockResolvedValue({ data: [], has_more: false });
    const missing = Object.assign(new Error("No such coupon"), { code: "resource_missing" });
    mocks.stripe.coupons.del.mockRejectedValue(missing);
    const response = await DELETE(new Request("http://localhost"), { params: Promise.resolve({ id: "3" }) });
    expect(response.status).toBe(200);
  });

  it("falha no Stripe depois de inativar local retorna 502 genérico, sem error.message cru", async () => {
    mocks.findFirstCoupon.mockResolvedValue({ id: 3, code: "X", stripeCouponId: "cup_local", active: true });
    mocks.stripe.promotionCodes.list.mockRejectedValue(new Error("stripe secret detail"));
    const response = await DELETE(new Request("http://localhost"), { params: Promise.resolve({ id: "3" }) });
    expect(response.status).toBe(502);
    const payload = await response.json();
    expect(payload.error).not.toContain("secret");
    expect(payload.coupon.active).toBe(false);
  });
});

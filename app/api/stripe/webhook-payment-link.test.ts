import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  constructEvent: vi.fn(),
  retrieveSession: vi.fn(),
  listLineItems: vi.fn(),
  findAudit: vi.fn(),
  insertAudit: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    query: {
      users: { findFirst: vi.fn() },
      courses: { findFirst: vi.fn() },
      materials: { findFirst: vi.fn() },
      courseOffers: { findFirst: vi.fn() },
      adminAuditLogs: { findFirst: mocks.findAudit },
    },
    insert: () => ({ values: mocks.insertAudit }),
  },
  fulfillCoursePurchase: vi.fn(),
  fulfillMaterialPurchase: vi.fn(),
}));
vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    webhooks: { constructEvent: mocks.constructEvent },
    checkout: { sessions: { retrieve: mocks.retrieveSession, listLineItems: mocks.listLineItems, list: vi.fn() } },
    coupons: { retrieve: vi.fn() },
  }),
  getExpectedStripeLivemode: () => true,
  getSessionCouponIds: () => [],
  countUserCouponRedemptions: async () => 0,
  MAX_COUPON_REDEMPTIONS_PER_USER: 1,
  StripeConfigurationError: class extends Error { code = "STRIPE_NOT_CONFIGURED"; status = 503; },
}));
vi.mock("@/lib/email", () => ({ sendEmailNotification: mocks.sendEmail }));
vi.mock("@/lib/stripe-refund", () => ({ revokeStripePurchaseAccess: vi.fn() }));

import { POST } from "./webhook/route";

function webhookRequest() {
  return new Request("http://localhost/api/stripe/webhook", {
    method: "POST",
    headers: { "stripe-signature": "sig" },
    body: "{}",
  });
}

const paymentLinkSession = {
  id: "cs_link_1",
  payment_status: "paid",
  payment_link: "plink_1",
  metadata: {},
  client_reference_id: null,
  amount_total: 2490,
  currency: "brl",
  customer: null,
  customer_details: { email: "cliente@example.com", name: "Cliente" },
  payment_intent: "pi_1",
};

beforeEach(() => {
  vi.clearAllMocks();
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
  mocks.constructEvent.mockReturnValue({
    id: "evt_1",
    type: "checkout.session.completed",
    livemode: true,
    data: { object: paymentLinkSession },
  });
  mocks.retrieveSession.mockResolvedValue(paymentLinkSession);
  mocks.listLineItems.mockResolvedValue({ data: [{ description: "Workbook", quantity: 1, currency: "brl", amount_total: 2490 }] });
  mocks.findAudit.mockResolvedValue(null);
  mocks.insertAudit.mockResolvedValue(undefined);
  mocks.sendEmail.mockResolvedValue({ success: true, configured: true, dispatchedTo: "admin@example.com" });
});

describe("webhook: compra por Payment Link sem metadados", () => {
  it("registra na auditoria, alerta por e-mail e responde 200 (sem loop 422)", async () => {
    const response = await POST(webhookRequest());
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ received: true, paymentLinkPurchase: true });
    expect(mocks.insertAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "payment_link_purchase",
        targetEmail: "cliente@example.com",
        details: expect.stringContaining("cs_link_1"),
      }),
    );
    expect(mocks.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ subject: expect.stringContaining("entrega manual") }),
    );
  });

  it("mesma sessão de novo (Pix async) não duplica registro nem alerta", async () => {
    mocks.findAudit.mockResolvedValue({ id: 3 });
    const response = await POST(webhookRequest());
    expect(response.status).toBe(200);
    expect(mocks.insertAudit).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });
});

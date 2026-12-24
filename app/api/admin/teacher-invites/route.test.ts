import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  allowLimitedRequest: vi.fn(async () => true),
  findUser: vi.fn(),
  transaction: vi.fn(),
  logAdminActivity: vi.fn(async () => undefined),
}));

vi.mock("@/lib/admin-auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/contact-rate-limit", () => ({
  allowLimitedRequest: mocks.allowLimitedRequest,
  getRequestIp: () => "127.0.0.1",
}));
vi.mock("@/lib/admin-audit", () => ({
  ADMIN_AUDIT_ACTIONS: {
    TEACHER_INVITE_CREATE: "teacher_invite_create",
    TEACHER_INVITE_REVOKE: "teacher_invite_revoke",
    TEACHER_INVITE_ACCEPT: "teacher_invite_accept",
  },
  logAdminActivity: mocks.logAdminActivity,
}));
vi.mock("@/lib/teacher-invite", () => ({
  TEACHER_INVITE_TTL_MS: 7 * 24 * 60 * 60 * 1000,
  TEACHER_INVITE_TOKEN_PATTERN: /^[a-f0-9]{64}$/,
  buildTeacherInviteUrl: (token: string) => `https://example.com/convite-professor#token=${token}`,
  ensureTeacherInviteSchema: vi.fn(async () => true),
  generateTeacherInviteToken: () => "a".repeat(64),
  hashTeacherInviteToken: (token: string) => `hash-${token.slice(0, 8)}`,
  isTeacherInviteTableMissing: () => false,
}));
vi.mock("@/lib/db", () => ({
  db: {
    query: { users: { findFirst: mocks.findUser } },
    transaction: mocks.transaction,
  },
}));

import { POST } from "./route";

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/admin/teacher-invites", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

describe("convite de professor (admin)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.allowLimitedRequest.mockResolvedValue(true);
    mocks.requireAdmin.mockResolvedValue({ user: { email: "admin@example.com", role: "admin" } });
    mocks.findUser.mockResolvedValue(undefined);
    mocks.transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        update: vi.fn().mockReturnValue({ set: vi.fn().mockReturnValue({ where: vi.fn(async () => undefined) }) }),
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockReturnValue({
            returning: vi.fn(async () => [{
              id: 7, name: "Professora", email: "prof@example.com",
              expiresAt: new Date(Date.now() + 1000), createdAt: new Date(),
            }]),
          }),
        }),
      };
      return callback(tx);
    });
  });

  it("não-admin não convida", async () => {
    mocks.requireAdmin.mockResolvedValue(null);
    const response = await POST(jsonRequest({ name: "Professora", email: "prof@example.com" }));
    expect(response.status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("cria convite, devolve link uma vez e audita sem gravar token puro", async () => {
    const response = await POST(jsonRequest({ name: "Professora", email: "Prof@Example.com" }));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.inviteUrl).toContain("/convite-professor#token=");
    expect(data.invite).not.toHaveProperty("tokenHash");
    expect(mocks.logAdminActivity).toHaveBeenCalledWith(expect.objectContaining({
      adminEmail: "admin@example.com",
      action: "teacher_invite_create",
      targetEmail: "prof@example.com",
    }));
  });

  it("quem já é professor aprovado não recebe convite", async () => {
    mocks.findUser.mockResolvedValue({ id: 3, role: "professor", approvalStatus: "approved", deletedAt: null });
    const response = await POST(jsonRequest({ name: "Professora", email: "prof@example.com" }));
    expect(response.status).toBe(409);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("conta administrativa não recebe convite de professor", async () => {
    mocks.findUser.mockResolvedValue({ id: 4, role: "admin", approvalStatus: "approved", deletedAt: null });
    const response = await POST(jsonRequest({ name: "Admin", email: "admin2@example.com" }));
    expect(response.status).toBe(409);
  });
});

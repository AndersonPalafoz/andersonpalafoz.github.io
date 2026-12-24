import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  allowLimitedRequest: vi.fn(async () => true),
  findUser: vi.fn(),
  findInvite: vi.fn(),
  transaction: vi.fn(),
  logAdminActivity: vi.fn(async () => undefined),
}));

vi.mock("next-auth/next", () => ({ getServerSession: mocks.getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/contact-rate-limit", () => ({
  allowLimitedRequest: mocks.allowLimitedRequest,
  getRequestIp: () => "127.0.0.1",
}));
vi.mock("@/lib/admin-audit", () => ({
  ADMIN_AUDIT_ACTIONS: { TEACHER_INVITE_ACCEPT: "teacher_invite_accept" },
  logAdminActivity: mocks.logAdminActivity,
}));
vi.mock("@/lib/teacher-invite", () => ({
  TEACHER_INVITE_TOKEN_PATTERN: /^[a-f0-9]{64}$/,
  ensureTeacherInviteSchema: vi.fn(async () => true),
  hashTeacherInviteToken: (token: string) => `hash-${token.slice(0, 8)}`,
  isTeacherInviteTableMissing: () => false,
}));
vi.mock("@/lib/db", () => ({
  db: {
    query: {
      users: { findFirst: mocks.findUser },
      teacherInvites: { findFirst: mocks.findInvite },
    },
    transaction: mocks.transaction,
  },
}));

import { POST } from "./route";

const TOKEN = "b".repeat(64);

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/teacher-invites/accept", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const pendingUser = {
  id: 11, name: "Professora", email: "prof@example.com",
  role: "user", approvalStatus: "pending", deletedAt: null, mustChangePassword: false,
};
const validInvite = {
  id: 7, name: "Professora", email: "prof@example.com",
  invitedByEmail: "admin@example.com",
  expiresAt: new Date(Date.now() + 60_000), acceptedAt: null, revokedAt: null,
};

describe("aceite do convite de professor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.allowLimitedRequest.mockResolvedValue(true);
    mocks.getServerSession.mockResolvedValue({ user: { email: "prof@example.com" } });
    mocks.findUser.mockResolvedValue(pendingUser);
    mocks.findInvite.mockResolvedValue(validInvite);
    mocks.transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => {
      let call = 0;
      const tx = {
        update: vi.fn().mockImplementation(() => {
          call += 1;
          const returning = call === 1
            ? vi.fn(async () => [{ id: 7, name: "Professora", invitedByEmail: "admin@example.com" }])
            : vi.fn(async () => [{ id: 11 }]);
          return { set: vi.fn().mockReturnValue({ where: vi.fn().mockReturnValue({ returning }) }) };
        }),
      };
      return callback(tx);
    });
  });

  it("sem sessão não aceita", async () => {
    mocks.getServerSession.mockResolvedValue(null);
    const response = await POST(jsonRequest({ token: TOKEN }));
    expect(response.status).toBe(401);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("e-mail diferente do convidado não aceita nem consome", async () => {
    mocks.getServerSession.mockResolvedValue({ user: { email: "outra@example.com" } });
    mocks.findUser.mockResolvedValue({ ...pendingUser, email: "outra@example.com" });
    const response = await POST(jsonRequest({ token: TOKEN }));
    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe("invite_email_mismatch");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("convite expirado/revogado é recusado", async () => {
    mocks.findInvite.mockResolvedValue({ ...validInvite, revokedAt: new Date() });
    const response = await POST(jsonRequest({ token: TOKEN }));
    expect(response.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("conta administrativa não consome nem é rebaixada", async () => {
    mocks.findUser.mockResolvedValue({ ...pendingUser, role: "super_admin", approvalStatus: "approved" });
    const response = await POST(jsonRequest({ token: TOKEN }));
    expect(response.status).toBe(409);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("aceite válido promove a professor aprovado e audita", async () => {
    const response = await POST(jsonRequest({ token: TOKEN }));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.redirectTo).toBe("/professor");
    expect(mocks.logAdminActivity).toHaveBeenCalledWith(expect.objectContaining({
      adminEmail: "admin@example.com",
      action: "teacher_invite_accept",
      targetEmail: "prof@example.com",
    }));
  });
});

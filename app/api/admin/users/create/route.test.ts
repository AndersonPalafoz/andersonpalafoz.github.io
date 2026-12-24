import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  allowLimitedRequest: vi.fn(async () => true),
  findFirst: vi.fn(),
  insert: vi.fn(),
  logAdminActivity: vi.fn(async () => undefined),
}));

vi.mock("@/lib/admin-auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/contact-rate-limit", () => ({ allowLimitedRequest: mocks.allowLimitedRequest }));
vi.mock("@/lib/admin-audit", () => ({
  ADMIN_AUDIT_ACTIONS: { CREATE: "create" },
  logAdminActivity: mocks.logAdminActivity,
}));
vi.mock("@/lib/db", () => ({
  db: { query: { users: { findFirst: mocks.findFirst } }, insert: mocks.insert },
}));

import { POST } from "./route";

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/admin/users/create", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

describe("criação manual de conta (M10)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.allowLimitedRequest.mockResolvedValue(true);
    mocks.requireAdmin.mockResolvedValue({ user: { email: "admin@example.com", role: "admin" } });
    mocks.findFirst.mockResolvedValue(undefined);
    mocks.insert.mockReturnValue({
      values: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          { id: 5, email: "prof@example.com", name: "Professora", role: "professor", approvalStatus: "approved" },
        ]),
      }),
    });
  });

  it("recusa email malformado e nome fora do teto sem inserir", async () => {
    expect((await POST(jsonRequest({ email: "sem-arroba", name: "Ana", role: "user" }))).status).toBe(400);
    expect((await POST(jsonRequest({ email: "ana@example.com", name: "a".repeat(181), role: "user" }))).status).toBe(400);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("recusa corpo acima do limite (M7)", async () => {
    const response = await POST(jsonRequest({ email: "ana@example.com", name: "Ana", lixo: "a".repeat(8192) }));
    expect(response.status).toBe(413);
  });

  it("respeita o limite de ritmo por admin", async () => {
    mocks.allowLimitedRequest.mockResolvedValue(false);
    const response = await POST(jsonRequest({ email: "ana@example.com", name: "Ana", role: "user" }));
    expect(response.status).toBe(429);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("professor não nasce por criação direta: exige convite com aceite", async () => {
    const response = await POST(jsonRequest({ email: "Prof@Example.com", name: "Professora", role: "professor" }));
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("teacher_invite_required");
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("cria aluno aprovado e registra auditoria de quem criou", async () => {
    const response = await POST(jsonRequest({ email: "Aluno@Example.com", name: "Aluno", role: "user" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(mocks.logAdminActivity).toHaveBeenCalledWith(
      expect.objectContaining({ adminEmail: "admin@example.com", action: "create", targetEmail: "aluno@example.com" }),
    );
  });
});

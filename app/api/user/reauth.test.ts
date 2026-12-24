import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/lib/password";

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  requireApprovedUser: vi.fn(),
  allowLimitedRequest: vi.fn(async () => true),
  findFirst: vi.fn(),
  insert: vi.fn(),
  select: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession: mocks.getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/admin-auth", () => ({ requireApprovedUser: mocks.requireApprovedUser }));
vi.mock("@/lib/contact-rate-limit", () => ({ allowLimitedRequest: mocks.allowLimitedRequest }));
vi.mock("@/lib/db", () => ({
  db: {
    query: { notifications: { findFirst: mocks.findFirst } },
    insert: mocks.insert,
    select: mocks.select,
  },
}));

import { POST as exportPost } from "./export/route";
import { POST as deletePost } from "./delete-request/route";

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/user/teste", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const passwordUser = {
  id: 9,
  name: "Aluna",
  email: "aluna@example.com",
  role: "user",
  passwordHash: hashPassword("SenhaForte!2026"),
};

describe("reautenticação em exportar/excluir (M11)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.allowLimitedRequest.mockResolvedValue(true);
    mocks.getServerSession.mockResolvedValue({ user: { email: passwordUser.email } });
    mocks.requireApprovedUser.mockResolvedValue({ user: passwordUser });
  });

  it("exportar sem a senha atual é recusado mesmo com sessão aprovada", async () => {
    const response = await exportPost(jsonRequest({}));
    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe("reauth_required");
  });

  it("exportar com senha errada é recusado", async () => {
    const response = await exportPost(jsonRequest({ currentPassword: "errada" }));
    expect(response.status).toBe(403);
  });

  it("excluir digitando EXCLUIR mas sem a senha atual é recusado", async () => {
    const response = await deletePost(jsonRequest({ confirm: "EXCLUIR" }));
    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe("reauth_required");
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("excluir com corpo gigante é cortado pelo limite (M7)", async () => {
    const response = await deletePost(jsonRequest({ confirm: "EXCLUIR", lixo: "a".repeat(8192) }));
    expect(response.status).toBe(413);
  });
});

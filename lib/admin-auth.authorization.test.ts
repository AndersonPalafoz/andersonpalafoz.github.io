import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  findFirst: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession: mocks.getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/db", () => ({
  db: { query: { users: { findFirst: mocks.findFirst } } },
}));

import { requireAdmin, requireApprovedUser, requireSuperAdmin } from "./admin-auth";

const session = { user: { email: "admin@example.com", role: "admin" } };

describe("guardas de autorização administrativa", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getServerSession.mockResolvedValue(session);
    mocks.findFirst.mockResolvedValue({
      id: 4,
      email: "admin@example.com",
      role: "admin",
      approvalStatus: "approved",
      deletedAt: null,
    });
  });

  it("permite administrador ativo e aprovado", async () => {
    const result = await requireAdmin();

    expect(result?.user).toMatchObject({ id: 4, role: "admin" });
    expect(mocks.findFirst).toHaveBeenCalledOnce();
  });

  it.each([
    ["pendente", { approvalStatus: "pending", deletedAt: null }],
    ["suspenso/excluído", { approvalStatus: "approved", deletedAt: new Date() }],
  ])("nega conta %s", async (_label, accountState) => {
    mocks.findFirst.mockResolvedValue({
      id: 4,
      email: "admin@example.com",
      role: "admin",
      ...accountState,
    });

    await expect(requireAdmin()).resolves.toBeNull();
  });

  it("nega acesso administrativo a professor", async () => {
    mocks.findFirst.mockResolvedValue({
      id: 9,
      email: "admin@example.com",
      role: "professor",
      approvalStatus: "approved",
      deletedAt: null,
    });

    await expect(requireAdmin()).resolves.toBeNull();
  });

  it("também exige conta ativa e aprovada no guarda de superadministrador", async () => {
    mocks.getServerSession.mockResolvedValue({
      user: { email: "palafozanderson@gmail.com", role: "admin" },
    });
    mocks.findFirst.mockResolvedValue({
      id: 1,
      email: "palafozanderson@gmail.com",
      role: "admin",
      approvalStatus: "pending",
      deletedAt: null,
    });

    await expect(requireSuperAdmin()).resolves.toBeNull();
  });

  it("requireApprovedUser permite aluno aprovado e devolve id/papel do banco", async () => {
    mocks.getServerSession.mockResolvedValue({
      user: { email: "aluno@example.com", role: "admin" },
    });
    mocks.findFirst.mockResolvedValue({
      id: 7,
      email: "aluno@example.com",
      role: "user",
      approvalStatus: "approved",
      deletedAt: null,
    });

    const result = await requireApprovedUser();

    expect(result?.user.id).toBe(7);
    expect(result?.session.user).toMatchObject({ id: 7, role: "user" });
  });

  it.each([
    ["pendente", { approvalStatus: "pending", deletedAt: null }],
    ["recusado", { approvalStatus: "rejected", deletedAt: null }],
    ["excluído", { approvalStatus: "approved", deletedAt: new Date() }],
  ])("requireApprovedUser nega conta %s", async (_label, accountState) => {
    mocks.findFirst.mockResolvedValue({
      id: 7,
      email: "admin@example.com",
      role: "user",
      ...accountState,
    });

    await expect(requireApprovedUser()).resolves.toBeNull();
  });

  it("requireApprovedUser nega sem sessão", async () => {
    mocks.getServerSession.mockResolvedValue(null);

    await expect(requireApprovedUser()).resolves.toBeNull();
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });
});

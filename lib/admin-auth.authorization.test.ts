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

import { canManageCourse, requireAdmin, requireSuperAdmin } from "./admin-auth";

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

  it("não autoriza professor por nome editável ou curso sem responsável", async () => {
    mocks.findFirst.mockResolvedValue({ id: 9, email: "teacher@example.com", role: "professor", approvalStatus: "approved", deletedAt: null });
    await expect(canManageCourse({ user: { id: 9, email: "teacher@example.com", role: "professor" } }, 1)).resolves.toBe(false);
  });

  it("permite gestão de curso a administrador aprovado", async () => {
    await expect(canManageCourse({ user: { id: 4, email: "admin@example.com", role: "admin" } }, 1)).resolves.toBe(true);
  });

  it("nega gestão de curso a administrador desativado", async () => {
    mocks.findFirst.mockResolvedValue({ id: 4, email: "admin@example.com", role: "admin", approvalStatus: "approved", deletedAt: new Date() });
    await expect(canManageCourse({ user: { id: 4, email: "admin@example.com", role: "admin" } }, 1)).resolves.toBe(false);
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
});

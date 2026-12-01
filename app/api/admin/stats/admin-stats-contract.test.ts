import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  getAdminStats: vi.fn(),
  getAdminCommerceStats: vi.fn(),
}));

vi.mock("@/lib/admin-auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/db", () => ({
  getAdminStats: mocks.getAdminStats,
  getAdminCommerceStats: mocks.getAdminCommerceStats,
}));
vi.mock("@/lib/role-capabilities", () => ({
  isSuperadmin: (user: { email?: string; role?: string }) =>
    user.email === "palafozanderson@gmail.com" || user.role === "super_admin",
}));

import { GET } from "./route";

const adminSession = { user: { email: "admin@example.com", role: "admin" } };

describe("API de estatísticas administrativas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue(adminSession);
    mocks.getAdminStats.mockResolvedValue({ totalUsers: 10 });
    mocks.getAdminCommerceStats.mockResolvedValue({ revenue: 100 });
  });

  it("nega acesso sem sessão autorizada antes de consultar dados globais", async () => {
    mocks.requireAdmin.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(403);
    expect(mocks.getAdminStats).not.toHaveBeenCalled();
    expect(mocks.getAdminCommerceStats).not.toHaveBeenCalled();
  });

  it("retorna estatísticas gerais ao administrador sem expor dados comerciais", async () => {
    const response = await GET();
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toEqual({ totalUsers: 10, commerce: null });
    expect(mocks.getAdminStats).toHaveBeenCalledOnce();
    expect(mocks.getAdminCommerceStats).not.toHaveBeenCalled();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("retorna estatísticas comerciais somente ao superadministrador", async () => {
    mocks.requireAdmin.mockResolvedValue({
      user: { email: "palafozanderson@gmail.com", role: "admin" },
    });

    const response = await GET();
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.commerce).toEqual({ revenue: 100 });
    expect(mocks.getAdminCommerceStats).toHaveBeenCalledOnce();
  });
});

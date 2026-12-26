import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSuperAdmin = vi.fn();
const logAdminActivity = vi.fn();
vi.mock("@/lib/admin-auth", () => ({
  requireSuperAdmin: () => requireSuperAdmin(),
}));
vi.mock("@/lib/admin-audit", () => ({
  ADMIN_AUDIT_ACTIONS: { ROLE_PREVIEW: "role_preview" },
  logAdminActivity: (entry: unknown) => logAdminActivity(entry),
}));

import { POST } from "./route";

function request(body: unknown, cookie?: string) {
  return new Request("https://exemplo.test/api/admin/role-preview", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("rota Ver como", () => {
  beforeEach(() => {
    requireSuperAdmin.mockReset();
    logAdminActivity.mockReset();
    requireSuperAdmin.mockResolvedValue({ user: { email: "super@exemplo.test" } });
    logAdminActivity.mockResolvedValue(undefined);
  });

  it("entrar grava cookie httpOnly de 7 dias e audita", async () => {
    const response = await POST(request({ role: "student" }));
    expect(response.status).toBe(200);
    const setCookie = response.headers.get("set-cookie") || "";
    expect(setCookie).toContain("ap_role_preview=student");
    expect(setCookie).toContain(`Max-Age=${7 * 24 * 60 * 60}`);
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(logAdminActivity).toHaveBeenCalledTimes(1);
    await expect(response.json()).resolves.toMatchObject({
      previewRole: "student",
      refreshed: false,
    });
  });

  it("renovar o mesmo papel estende o prazo sem poluir a auditoria", async () => {
    const response = await POST(
      request({ role: "professor", refresh: true }, "ap_role_preview=professor"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("ap_role_preview=professor");
    expect(logAdminActivity).not.toHaveBeenCalled();
    await expect(response.json()).resolves.toMatchObject({ refreshed: true });
  });

  it("cookie vencido com papel salvo reentra auditado, sem cair para superadmin", async () => {
    const response = await POST(request({ role: "student", refresh: true }));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("ap_role_preview=student");
    expect(logAdminActivity).toHaveBeenCalledTimes(1);
  });

  it("sair manualmente limpa o cookie e audita", async () => {
    const response = await POST(request({ role: null }, "ap_role_preview=student"));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(logAdminActivity).toHaveBeenCalledTimes(1);
  });

  it("sem superadmin, nada é gravado", async () => {
    requireSuperAdmin.mockResolvedValue(null);
    const response = await POST(request({ role: "student" }));
    expect(response.status).toBe(403);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(logAdminActivity).not.toHaveBeenCalled();
  });
});

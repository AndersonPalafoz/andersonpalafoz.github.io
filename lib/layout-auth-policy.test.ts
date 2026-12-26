import { describe, expect, it } from "vitest";
import { decideLayoutAccess, type LayoutDbUser } from "./layout-auth-policy";

const user = (overrides: Partial<NonNullable<LayoutDbUser>> = {}): LayoutDbUser => ({
  role: "user",
  approvalStatus: "approved",
  deletedAt: null,
  mustChangePassword: false,
  ...overrides,
});

describe("decideLayoutAccess — papel relido do banco", () => {
  it("sem sessão ou sem usuário no banco vai ao login da área", () => {
    expect(decideLayoutAccess("admin", false, null)).toEqual({ allowed: false, redirectTo: "/login?callbackUrl=/admin" });
    expect(decideLayoutAccess("professor", true, null)).toEqual({ allowed: false, redirectTo: "/login?callbackUrl=/professor" });
    expect(decideLayoutAccess("dashboard", true, null)).toEqual({ allowed: false, redirectTo: "/login?callbackUrl=/dashboard" });
  });

  it("admin rebaixado no banco não renderiza o painel (claims antigas não valem)", () => {
    expect(decideLayoutAccess("admin", true, user({ role: "admin" })).allowed).toBe(true);
    expect(decideLayoutAccess("admin", true, user({ role: "super_admin" })).allowed).toBe(true);
    expect(decideLayoutAccess("admin", true, user({ role: "professor" })).allowed).toBe(false);
    expect(decideLayoutAccess("admin", true, user({ role: "admin", approvalStatus: "pending" })).allowed).toBe(false);
  });

  it("professor exige papel atual aprovado; pendente/recusado têm destino próprio", () => {
    expect(decideLayoutAccess("professor", true, user({ role: "professor" })).allowed).toBe(true);
    expect(decideLayoutAccess("professor", true, user({ role: "admin" })).allowed).toBe(true);
    expect(decideLayoutAccess("professor", true, user())).toMatchObject({ allowed: false, redirectTo: "/acesso-pendente" });
    expect(decideLayoutAccess("professor", true, user({ role: "professor", approvalStatus: "rejected" }))).toMatchObject({ allowed: false, redirectTo: "/acesso-negado?reason=blocked" });
  });

  it("excluído e senha temporária são barrados em qualquer área", () => {
    for (const area of ["admin", "professor", "dashboard"] as const) {
      expect(decideLayoutAccess(area, true, user({ role: "admin", deletedAt: new Date() })).allowed).toBe(false);
      expect(decideLayoutAccess(area, true, user({ role: "admin", mustChangePassword: true }))).toMatchObject({ allowed: false, redirectTo: "/primeiro-acesso" });
    }
  });

  it("dashboard: aprovado ou admin; pendente espera liberação", () => {
    expect(decideLayoutAccess("dashboard", true, user()).allowed).toBe(true);
    expect(decideLayoutAccess("dashboard", true, user({ role: "admin", approvalStatus: "pending" })).allowed).toBe(true);
    expect(decideLayoutAccess("dashboard", true, user({ approvalStatus: "pending" }))).toMatchObject({ allowed: false, redirectTo: "/acesso-pendente" });
  });
});

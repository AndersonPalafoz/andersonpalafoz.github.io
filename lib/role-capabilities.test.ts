import { describe, expect, it } from "vitest";
import { SUPER_ADMIN_EMAIL, canAccessAdminPortal, canAccessProfessorPortal, getEffectiveRole, isAdminRole, isSuperadmin, isTeacherOrAdminRole } from "./role-capabilities";

describe("role capabilities", () => {
  it("não concede superadmin só pelo e-mail: o papel vem somente do banco", () => {
    // E-mail sozinho não concede nada.
    expect(getEffectiveRole({ email: "palafozanderson@gmail.com", role: "user" })).toBe("student");
    expect(isSuperadmin({ email: "palafozanderson@gmail.com", role: "user" })).toBe(false);
    // PROVISÓRIO (enum sem super_admin): a conta do Anderson, com role
    // "admin" no banco, continua superadmin até a migração do enum.
    expect(getEffectiveRole({ email: "palafozanderson@gmail.com", role: "admin" })).toBe("superadmin");
    expect(isSuperadmin({ email: "palafozanderson@gmail.com", role: "admin" })).toBe(true);
    // Outro admin, sem o e-mail legado, é só admin.
    expect(getEffectiveRole({ email: "outro@exemplo.com", role: "admin" })).toBe("admin");
    expect(isSuperadmin({ email: "outro@exemplo.com", role: "admin" })).toBe(false);
  });

  it("reconhece superadmin somente quando o papel no banco é super_admin", () => {
    const input = { email: "qualquer@exemplo.com", role: "super_admin" as const };
    expect(getEffectiveRole(input)).toBe("superadmin");
    expect(isSuperadmin(input)).toBe(true);
  });

  it("limita o painel administrativo a admin e superadmin", () => {
    expect(canAccessAdminPortal({ role: "admin" })).toBe(true);
    expect(canAccessAdminPortal({ role: "professor" })).toBe(false);
    expect(canAccessAdminPortal({ role: "user" })).toBe(false);
  });

  it("permite que admin, superadmin e professor acessem as operações docentes", () => {
    expect(canAccessProfessorPortal({ role: "professor" })).toBe(true);
    expect(canAccessProfessorPortal({ role: "admin" })).toBe(true);
    expect(canAccessProfessorPortal({ email: "palafozanderson@gmail.com", role: "admin" })).toBe(true);
    expect(canAccessProfessorPortal({ role: "user" })).toBe(false);
  });

  it("isAdminRole/isTeacherOrAdminRole toleram super_admin (migração futura do enum)", () => {
    expect(SUPER_ADMIN_EMAIL).toBe("palafozanderson@gmail.com");
    for (const role of ["admin", "super_admin", "superadmin"]) {
      expect(isAdminRole(role)).toBe(true);
      expect(isTeacherOrAdminRole(role)).toBe(true);
    }
    expect(isAdminRole("professor")).toBe(false);
    expect(isTeacherOrAdminRole("professor")).toBe(true);
    for (const role of ["user", "student", "", null, undefined]) {
      expect(isAdminRole(role)).toBe(false);
      expect(isTeacherOrAdminRole(role)).toBe(false);
    }
    // Sem e-mail: helper de papel não concede superadmin a ninguém.
    expect(isSuperadmin({ email: SUPER_ADMIN_EMAIL, role: "professor" })).toBe(false);
  });
});

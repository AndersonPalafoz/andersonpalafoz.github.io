import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const quickAccess = readFileSync(resolve(root, "components/panel-quick-access.tsx"), "utf8");
const dashboardShell = readFileSync(resolve(root, "app/dashboard/dashboard-shell.tsx"), "utf8");
const adminLayout = readFileSync(resolve(root, "app/admin/layout.tsx"), "utf8");
const professorLayout = readFileSync(resolve(root, "app/professor/layout.tsx"), "utf8");

describe("atalhos diretos entre áreas", () => {
  it("filtra atalhos administrativos, docentes e exclusivos de superadmin pela capacidade efetiva", () => {
    expect(quickAccess).toContain("useRolePreview");
    expect(quickAccess).toContain("visibleRole");
    expect(quickAccess).toContain("superadminOnly");
    expect(quickAccess).not.toContain('href: "/admin/cms"');
    expect(quickAccess).toContain('href: "/admin/cupons"');
    expect(quickAccess).toContain('href: "/professor"');
  });

  it("disponibiliza a troca de área nos layouts e na navegação mobile administrativa", () => {
    expect(dashboardShell).toContain("teacherNavItems");
    expect(dashboardShell).toContain('href: "/professor"');
    expect(adminLayout).toContain("DashboardShell");
    expect(professorLayout).toContain("DashboardShell");
    // A navegação mobile administrativa vive no DashboardShell
    // (components/admin-mobile-nav.tsx foi removido — ADM-12);
    // o href "/professor" já é assertado acima neste mesmo teste.
    expect(dashboardShell).toContain('label: "Docência — hoje"');
  });
});

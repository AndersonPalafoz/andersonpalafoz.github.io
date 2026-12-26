import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

// Páginas cujas APIs exigem requireSuperAdmin no servidor.
const superadminOnlyHrefs = [
  "/admin/cupons",
  "/admin/auditoria",
  "/admin/atividades",
  "/admin/matriculas",
  "/admin/liberacao-acesso",
];

describe("menu admin × superadmin sem desencontro de permissão", () => {
  it("itens exclusivos do superadmin não aparecem no menu do admin comum", () => {
    const shell = read("app/dashboard/dashboard-shell.tsx");
    const adminBlock = shell.slice(
      shell.indexOf("const adminNavItems"),
      shell.indexOf("const superadminNavItems"),
    );
    const superBlock = shell.slice(
      shell.indexOf("const superadminNavItems"),
      shell.indexOf("const publicNavItems"),
    );
    for (const href of superadminOnlyHrefs) {
      expect(adminBlock).not.toContain(`href: "${href}"`);
      expect(superBlock).toContain(`href: "${href}"`);
    }
    // Seção de superadministração só é montada para o papel superadmin.
    expect(shell).toContain('visibleRole === "superadmin" ? [{ label: "Superadministração"');
  });

  it("atalhos da home administrativa só oferecem matrículas/liberação ao superadmin", () => {
    const page = read("app/admin/page.tsx");
    const superSpreads = [...page.matchAll(/\.\.\.\(superadmin \? \[([\s\S]*?)\] : \[\]\)/g)].map((match) => match[1]).join("\n");
    const superSpread = superSpreads;
    expect(superSpread).toContain('href: "/admin/matriculas"');
    expect(superSpread).toContain('href: "/admin/liberacao-acesso"');
    expect(page).not.toContain("moderação e auditoria");
  });

  it("exportar usuários em CSV só aparece para o superadmin", () => {
    const page = read("app/admin/usuarios/page.tsx");
    const exportLinks = page.match(/\/api\/admin\/export-users/g) ?? [];
    const gatedLinks = page.match(/\{isSuperadmin && <a href="\/api\/admin\/export-users"/g) ?? [];
    expect(exportLinks.length).toBeGreaterThan(0);
    expect(gatedLinks.length).toBe(exportLinks.length);
  });

  it("páginas exclusivas explicam a restrição em vez de erro ou saída muda", () => {
    for (const page of [
      "app/admin/cupons/page.tsx",
      "app/admin/auditoria/page.tsx",
      "app/admin/atividades/page.tsx",
      "app/admin/matriculas/page.tsx",
      "app/admin/liberacao-acesso/page.tsx",
    ]) {
      const source = read(page);
      expect(source).toContain("SuperadminOnlyNotice");
      expect(source).not.toContain('window.location.href = "/"');
    }
    const notice = read("components/superadmin-only-notice.tsx");
    expect(notice).toContain("Área exclusiva do superadministrador");
    expect(notice).toContain('href="/admin"');
  });
});

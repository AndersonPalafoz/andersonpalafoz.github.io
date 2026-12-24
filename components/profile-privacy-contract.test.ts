import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), "utf8");

describe("perfis: selo, CPF, privacidade e ver como aluno", () => {
  it("selo do papel usa papel efetivo (superadmin não vira Aluno)", () => {
    const page = read("app/dashboard/perfil/page.tsx");
    expect(page).toContain("roleLabel(getEffectiveRole(");
    expect(page).not.toContain("text-sm");
  });

  it("CPF mascarado, opcional e sem reenviar valor mascarado", () => {
    const form = read("components/profile-form.tsx");
    expect(form).toContain("maskedCpf");
    expect(form).toContain("CPF (opcional)");
    expect(form).toContain("cpfTouched ?");
    expect(form).not.toContain("text-sm");
  });

  it("exportar dados e solicitar exclusão com confirmação", () => {
    const section = read("components/profile-privacy-section.tsx");
    const exportRoute = read("app/api/user/export/route.ts");
    const deleteRoute = read("app/api/user/delete-request/route.ts");
    expect(section).toContain("/api/user/export");
    expect(section).toContain("EXCLUIR");
    expect(exportRoute).toContain("requireApprovedUser");
    // Reautenticação: senha atual ou Google recente (lib/reauth.ts),
    // hash nunca exportado; conta só-Google não passa só com a sessão.
    expect(exportRoute).toContain("checkSensitiveReauth");
    expect(exportRoute).toContain("google_reauth_required");
    expect(exportRoute).not.toMatch(/profile:\s*\{[^}]*passwordHash/);
    expect(deleteRoute).toContain("checkSensitiveReauth");
    expect(section).toContain('prompt: "login"');
    expect(section).toContain('max_age: "0"');
    expect(deleteRoute).toContain('body.confirm !== "EXCLUIR"');
    expect(deleteRoute).toContain("account_delete_request");
  });

  it("ver como aluno somente leitura e auditado", () => {
    const preview = read("components/role-preview.tsx");
    const route = read("app/api/admin/role-preview/route.ts");
    const proxy = read("proxy.ts");
    expect(preview).toContain('value="student"');
    expect(route).toContain("requireSuperAdmin");
    expect(route).toContain("ROLE_PREVIEW");
    expect(proxy).toContain("ap_role_preview");
    expect(proxy).toContain("somente leitura");
  });
});

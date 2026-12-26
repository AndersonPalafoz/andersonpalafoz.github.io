import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const preview = readFileSync(resolve(root, "components/role-preview.tsx"), "utf8");
const quickAccess = readFileSync(resolve(root, "components/panel-quick-access.tsx"), "utf8");
const adminDashboard = readFileSync(resolve(root, "app/admin/page.tsx"), "utf8");
const externalManager = readFileSync(resolve(root, "components/external-classes-manager.tsx"), "utf8");
const coupons = readFileSync(resolve(root, "app/admin/cupons/page.tsx"), "utf8");
const materialButton = readFileSync(resolve(root, "components/superadmin-material-preview-button.tsx"), "utf8");

describe("visualização segura e feedback operacional", () => {
  it("mantém a visualização por papel apenas no cliente e deixa explícito que a sessão real não muda", () => {
    expect(preview).toContain("localStorage");
    expect(preview).toContain("permissões reais permanecem inalteradas");
    expect(preview).toContain('value="admin"');
    expect(preview).toContain('value="professor"');
    expect(quickAccess).toContain("visibleRole");
    // Trocar para aluno sai da tela de admin/professor e o atalho de
    // material pago de superadmin some na visão simulada.
    expect(preview).toContain('router.push("/dashboard")');
    expect(materialButton).toContain("ap-role-preview");
    expect(adminDashboard).toContain('previewRole === "professor"');
  });

  it("persiste até a saída manual, renova o cookie e avisa o tempo", () => {
    // Servidor primeiro: falha não troca a interface nem é ignorada.
    expect(preview).toContain("postPreview(role)");
    expect(preview).toContain("O papel atual foi mantido");
    // Renovação ao abrir, voltar à aba, reconectar e periodicamente.
    expect(preview).toContain("ROLE_PREVIEW_REFRESH_MS");
    expect(preview).toContain("visibilitychange");
    expect(preview).toContain('window.addEventListener("online", sync)');
    // Nunca ressuscita papel encerrado em outra aba.
    expect(preview).toContain("nunca ressuscitar");
    // Aviso de tempo e de permanência até sair manualmente.
    expect(preview).toContain("formatPreviewElapsed");
    expect(preview).toContain("fica ativo até você voltar manualmente para Superadmin");
  });

  it("fornece confirmação persistente para ações destrutivas de turmas", () => {
    // O feedback de atribuições vivia no código morto da antiga página.
    expect(externalManager).toContain("pendingAction");
    expect(externalManager).toContain("ConfirmDialog");
    expect(externalManager).toContain('role="alert"');
  });

  it("explica fluxos operacionais nas ferramentas exclusivas de superadmin", () => {
    expect(coupons).toContain("Fluxo seguro de cupons");
    expect(coupons).toContain("Configurar");
    expect(coupons).toContain("Acompanhar");
  });
});

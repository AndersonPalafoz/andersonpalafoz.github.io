import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("perfil em abas, salvar fixo e segurança", () => {
  it("mega-página vira abas acessíveis com hash", () => {
    const page = read("app/dashboard/perfil/page.tsx");
    const tabs = read("components/profile-tabs.tsx");
    for (const label of ["Meus dados", "Conquistas", "Histórico e certificados", "Anotações", "Compras e recibos", "Segurança e privacidade"]) {
      expect(page).toContain(label);
    }
    expect(tabs).toContain('role="tablist"');
    expect(tabs).toContain("ArrowRight");
    expect(page).not.toContain("text-sm");
  });

  it("salvar fixo só habilita com alteração e CPF remascara", () => {
    const form = read("components/profile-form.tsx");
    expect(form).toContain("sticky bottom-3");
    expect(form).toContain("disabled={saving || !dirty}");
    expect(form).toContain("beforeunload");
    expect(form).toContain("30000");
    expect(form).toContain("Cancelar foto");
  });

  it("sessões revogáveis e 2FA honesto por provedor", () => {
    const security = read("components/profile-security-section.tsx");
    const route = read("app/api/user/sessions/revoke/route.ts");
    expect(security).toContain("Encerrar todas as sessões");
    expect(security).toContain("myaccount.google.com");
    expect(security).toContain("ainda não está disponível");
    expect(route).toContain("requireApprovedUser");
    expect(route).toContain("bumpSessionVersion");
  });

  it("dashboard chama o próximo passo de Continuar hoje", () => {
    const dashboard = read("app/dashboard/page.tsx");
    expect(dashboard).toContain("Continuar hoje");
    expect(dashboard).toContain('timeZone: "America/Bahia"');
  });
});

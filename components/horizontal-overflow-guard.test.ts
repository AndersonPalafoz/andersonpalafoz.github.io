import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Guarda de largura/rolagem horizontal (26/12/2026).
// Medição em produção: 29 rotas públicas × 7 larguras
// (320/360/390/768/1024/1440/1920) × claro/escuro = 406 combinações.
// Único overflow real: navbar em 320px estourava 24px e o botão de menu
// ficava cortado pelo overflow-x: clip global. Estes testes travam a
// correção e as guardas de modal, tabs, select e tabela larga.
const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("largura e rolagem horizontal", () => {
  it("navbar: botão de tema some abaixo de 380px e tema vai para o menu", () => {
    const navbar = read("components/navbar.tsx");
    expect(navbar).toContain(
      'className="relative hidden min-[380px]:block" ref={mobileThemeDropdownRef}',
    );
    expect(navbar).toContain('aria-label="Tema e acessibilidade"');
    expect(navbar).toContain("min-[380px]:hidden");
  });

  it("CSS global: modal, grid, célula e código não empurram a página", () => {
    const css = read("app/globals.css");
    expect(css).toContain(".modal-panel{max-width:100%;min-width:0;");
    expect(css).toContain(".grid > * { min-width: 0; }");
    expect(css).toContain("td, th { overflow-wrap: anywhere; }");
    expect(css).toContain("pre { max-width: 100%; overflow-x: auto; }");
    expect(css).toContain(
      '[role="dialog"], [role="alertdialog"] { max-width: calc(100vw - 2rem); }',
    );
    expect(css).toContain("overflow-x: clip");
  });

  it("tabs e select rolam/cabem dentro da viewport", () => {
    const tabs = read("components/ui/tabs.tsx");
    expect(tabs).toContain("max-w-full");
    expect(tabs).toContain("overflow-x-auto");
    const select = read("components/ui/select.tsx");
    expect(select).toContain("max-w-[calc(100vw-2rem)]");
  });

  it("tabela de relatórios acadêmicos rola dentro do cartão", () => {
    const page = read("app/admin/relatorios-academicos/page.tsx");
    expect(page).toContain('className="hidden overflow-x-auto md:block"');
    expect(page).toContain('aria-label="Tabela de relatórios acadêmicos');
  });

  it("sidebar interna nunca passa de 88vw no celular", () => {
    const shell = read("app/dashboard/dashboard-shell.tsx");
    expect(shell).toContain("max-w-[88vw]");
    const css = read("app/globals.css");
    expect(css).not.toContain("width: min(20rem, calc(100vw - 3.5rem))");
  });
});

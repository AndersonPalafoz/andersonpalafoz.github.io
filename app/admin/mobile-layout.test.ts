import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("painel administrativo em smartphones", () => {
  it("prioriza ações essenciais e a busca antes do gráfico em telas pequenas", () => {
    const page = read("app/admin/page.tsx");

    expect(page).toContain('quickActionGroups');
    expect(page).toContain('title: "Pessoas"');
    expect(page).toContain('title: "Ensino"');
    expect(page).toContain('title: "Operação"');
    expect(page).toContain('site-shell admin-dashboard-page py-4 sm:py-8');
    expect(page).not.toContain('site-shell admin-dashboard-page px-3');
    expect(page).toContain('grid min-w-0 auto-rows-fr gap-4 md:grid-cols-3');
    expect(page).not.toContain('bg-warn-50');
    expect(page).not.toContain('bg-success-50');
    // Hierarquia D: atenção/pendências, depois pessoas e busca, e só então
    // ensino com o gráfico — busca antes do gráfico também no celular.
    expect(page.indexOf('id="admin-atencao"')).toBeLessThan(page.indexOf("<AdminSearchWidget />"));
    expect(page.indexOf("<AdminSearchWidget />")).toBeLessThan(page.indexOf("<MonthlyActivityChart"));
    expect(page).not.toContain("min-w-[45rem]");
    // Gráfico legível no celular: lista HTML, SVG só de sm para cima.
    expect(page).toContain("monthly-chart-mobile space-y-3 sm:hidden");
    expect(page).toContain("monthly-chart-desktop hidden min-w-0 sm:block");
    // Busca não promete CPF (a API não busca CPF; privacidade).
    expect(page).not.toContain("CPF");
    expect(page).toContain("nome, e-mail ou título do curso");
  });

  it("CSS legado dos atalhos não força grade estreita no celular", () => {
    const globalStyles = read("app/globals.css");
    expect(globalStyles).toContain(".admin-action-grid {\n    grid-template-columns: repeat(2, minmax(0, 1fr));");
    expect(globalStyles).not.toMatch(/\.admin-action-grid,?\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
    expect(globalStyles).toContain(".teacher-action-grid {\n    grid-template-columns: minmax(0, 1fr);");
  });

  it("mantém pendências densas e o mapa detalhado acessíveis sem excesso visual", () => {
    const actionCenter = read("components/admin-action-center.tsx");
    const capabilityMap = read("components/admin-capability-map.tsx");
    const globalStyles = read("app/globals.css");

    expect(actionCenter).toContain('grid grid-cols-2 gap-2.5');
    expect(actionCenter).toContain('min-h-44');
    expect(actionCenter).toContain('Filtros das pendências');
    expect(actionCenter).toContain('Maior prioridade');
    expect(actionCenter).toContain('const visibleItems');
    expect(capabilityMap).toContain('<details className="group border-t border-border/70 md:hidden">');
    expect(capabilityMap).toContain('Explorar mapa completo de operações');
    expect(globalStyles).toContain('.admin-dashboard-page .admin-action-grid a');
    expect(globalStyles).toContain('.admin-dashboard-page .page-container');
    expect(globalStyles).not.toContain('.admin-dashboard-page {\n    padding: 0.75rem;');
  });
});

describe("admin sem cartões ovais, identidade e barra inferior legíveis", () => {
  it("usa raio curto nos cartões e ações do admin, sem CMS", () => {
    const page = read("app/admin/page.tsx");
    const superadmin = read("components/superadmin-control-center.tsx");
    const actionCenter = read("components/admin-action-center.tsx");

    expect(page).not.toContain("rounded-full");
    expect(page).not.toContain("rounded-3xl");
    expect(page).not.toContain("identidade, do conteúdo do site");
    expect(superadmin).not.toContain("rounded-full");
    expect(superadmin).not.toContain("rounded-3xl");
    expect(actionCenter).not.toContain("rounded-3xl");
  });

  it("mantém identidade e barra inferior legíveis no celular", () => {
    const shell = read("app/dashboard/dashboard-shell.tsx");
    const globalStyles = read("app/globals.css");

    expect(shell).toContain('mobileLabel: "Blog"');
    expect(shell).not.toContain('mobileLabel: "CMS"');
    expect(shell).not.toContain("text-[9px]");
    expect(shell).toContain("text-base font-bold");
    expect(globalStyles).toContain(":where(.text-xs, .text-sm)");
    expect(globalStyles).toContain("scroll-padding-bottom");
    expect(shell).toContain("Professor de Inglês");
    expect(globalStyles).toContain("width: min(20rem, calc(100vw - 3.5rem))");
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("auditoria restante Admin/Stripe/UX (24/12/2026)", () => {
  it("D2/D12: um hub só, fórum/mensagens buscados uma vez, com retry", () => {
    const page = read("app/admin/page.tsx");
    expect(page).not.toContain("AdminModerationHub");
    const hub = read("components/admin-action-center.tsx");
    expect(hub.match(/\/api\/admin\/forum/g)).toHaveLength(1);
    expect(hub.match(/\/api\/admin\/messages/g)).toHaveLength(1);
    expect(hub).toContain("/admin/reviews?mode=articles");
    expect(hub).toContain("Tentar de novo");
  });

  it("D3/D15: sidebar ordena pela área atual e recolhe o menu público", () => {
    const shell = read("app/dashboard/dashboard-shell.tsx");
    expect(shell).toContain("orderedSections");
    expect(shell).toContain('openSections["Menu principal do site"]');
    expect(shell).not.toContain(">Exclusivo<");
  });

  it("D4/D9/D13/D14: título único, KPI honesto com link, mobile sem esconder", () => {
    expect(read("components/admin-commerce-monitor.tsx")).not.toContain("Monitoramento comercial");
    expect(read("components/admin-search-widget.tsx")).not.toContain("Motor de Busca");
    const page = read("app/admin/page.tsx");
    expect(page).toContain("roleCounts?.student");
    expect(page).not.toContain("mobile: false");
    expect(page).not.toContain("Monitore o crescimento");
    expect(page).not.toContain("CPF");
    const kpi = read("components/student-style-dashboard-stats.tsx");
    expect(kpi).not.toContain("Atualizado");
    expect(kpi).toContain("Abrir fila");
  });

  it("F4/F5: auditoria com debounce/abort, sem botão morto, fuso Bahia", () => {
    const page = read("app/admin/auditoria/page.tsx");
    expect(page).toContain("AbortController");
    expect(page).toContain("}, 300);");
    expect(page).not.toContain(">Aplicar filtros<");
    expect(page).toContain('timeZone: "America/Bahia"');
    expect(read("app/api/admin/access-logs/route.ts")).toContain("-03:00");
  });

  it("erro ≠ vazio com retry em cupons, medalhas e mensagens", () => {
    for (const file of ["app/admin/cupons/page.tsx", "app/admin/medalhas/page.tsx", "app/admin/mensagens/page.tsx"]) {
      const source = read(file);
      expect(source, file).toContain("loadError");
      expect(source, file).toContain("Tentar de novo");
      expect(source, file).toContain('role="alert"');
    }
  });

  it("tabelas em cartão até lg/xl (comércio, auditoria, relatórios, dashboard, professor)", () => {
    for (const file of [
      "components/admin-commerce-monitor.tsx",
      "app/admin/auditoria/page.tsx",
      "app/admin/relatorios/page.tsx",
    ]) {
      const source = read(file);
      expect(source, file).toContain("lg:hidden");
      expect(source, file).toContain("hidden overflow-x-auto lg:block");
      expect(source, file).not.toContain("hidden overflow-x-auto md:block");
    }
    // Dashboard/professor: tabela só no XL (PC estreito com sidebar não espreme).
    for (const file of ["app/dashboard/page.tsx", "app/professor/page.tsx"]) {
      const source = read(file);
      expect(source, file).toContain("xl:hidden");
      expect(source, file).toContain("hidden overflow-x-auto xl:block");
    }
  });

  it("Stripe: Customer estável persistido (Lote 3), capa do produto preservada", () => {
    const checkout = read("app/api/stripe/checkout/route.ts");
    expect(checkout).not.toContain("customer_creation");
    expect(checkout.match(/customer: stripeCustomerId/g)).toHaveLength(3);
    const stripe = read("lib/stripe.ts");
    expect(stripe).toContain("if (product.images?.length) return;");
  });

  it("FAQ/Termos no fluxo real da vitrine e navy do certificado", () => {
    expect(read("app/faq/page.tsx")).toContain("comprar pelo carrinho do site");
    expect(read("app/termos/page.tsx")).toContain("comprados pelo carrinho do site");
    expect(read("app/termos/page.tsx")).toContain("em até 1 dia útil");
    expect(read("lib/certificate-pdf.ts")).toContain("rgb(11 / 255, 31 / 255, 58 / 255)");
  });

  it("fonte ≥16px nos arquivos do escopo (sem text-xs/text-sm)", () => {
    for (const file of [
      "components/admin-search-widget.tsx",
      "components/admin-commerce-monitor.tsx",
      "app/admin/cupons/page.tsx",
      "app/admin/auditoria/page.tsx",
    ]) {
      expect(read(file), file).not.toMatch(/\btext-(xs|sm)\b/);
    }
  });
});

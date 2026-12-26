import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CATEGORIAS_MATERIAIS_VITRINE, filtrarMateriaisVitrine, MATERIAIS_VITRINE } from "./materiais-vitrine";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("vitrine de materiais (B1/B2)", () => {
  it("nenhum link de compra Stripe não verificado; pago pede pelo WhatsApp", () => {
    const source = read("components/materiais-vitrine.tsx");
    expect(source).not.toContain("buy.stripe.com");
    expect(source).toContain("Pedir pelo WhatsApp");
    for (const item of MATERIAIS_VITRINE.filter((m) => m.preco)) {
      expect(item.href).toBeUndefined();
    }
  });

  it("busca encontra material da vitrine, com ou sem acento", () => {
    expect(filtrarMateriaisVitrine({ search: "Guia de Sobrevivência" }).map((m) => m.titulo)).toContain(
      "Guia de Sobrevivência em Inglês",
    );
    expect(filtrarMateriaisVitrine({ search: "sobrevivencia" })).toHaveLength(1);
    expect(filtrarMateriaisVitrine({ search: "workbook past" }).map((m) => m.titulo)).toEqual([
      "Workbook Past Simple: conte sua história em inglês",
    ]);
  });

  it("filtro de nível casa com faixas da vitrine; categoria filtra a vitrine", () => {
    const a1 = filtrarMateriaisVitrine({ level: "A1" });
    expect(a1.length).toBeGreaterThan(0);
    expect(a1.every((m) => m.nivel.includes("A1"))).toBe(true);
    expect(filtrarMateriaisVitrine({ level: "C2" }).map((m) => m.titulo)).toEqual([
      "Sintaxe Avançada e Subjuntivo",
    ]);
    expect(filtrarMateriaisVitrine({ category: "Worksheets" })).toHaveLength(0);
    expect(filtrarMateriaisVitrine({ category: "Guias de gramática" }).map((m) => m.titulo)).toEqual([
      "Tempos Verbais: Passado",
      "Verbos Modais",
      "Sintaxe Avançada e Subjuntivo",
    ]);
    expect(CATEGORIAS_MATERIAIS_VITRINE).toEqual([
      "Guias práticos",
      "Workbooks",
      "Carreira e trabalho",
      "Guias de gramática",
    ]);
    expect(MATERIAIS_VITRINE.every((m) => m.categoria.trim() !== "")).toBe(true);
    expect(filtrarMateriaisVitrine({})).toHaveLength(MATERIAIS_VITRINE.length);
  });

  it("busca com várias palavras é E, nunca OU (verbos modais sem Past Simple)", () => {
    expect(filtrarMateriaisVitrine({ search: "verbos modais" }).map((m) => m.titulo)).toEqual([
      "Verbos Modais",
    ]);
    expect(filtrarMateriaisVitrine({ search: "guias de gramática (PDF)" })).toHaveLength(3);
    expect(filtrarMateriaisVitrine({ search: "gramatica" })).toHaveLength(3);
  });

  it("página de materiais mostra categorias da vitrine mesmo sem banco", () => {
    const page = read("app/materiais/page.tsx");
    expect(page).toContain("categoriasMateriaisVitrine(vitrineItems)");
    expect(page).toContain("mesclarCatalogoComBanco(vitrineBanco)");
    const vitrine = read("components/materiais-vitrine.tsx");
    expect(vitrine).toContain("guias de gramática em PDF");
    expect(vitrine).toContain("{m.categoria} · {m.nivel}");
  });

  it("professor/admin veem a vitrine na mesma fonte da biblioteca, item a item", () => {
    const manager = read("components/materials-manager.tsx");
    expect(manager).toContain("Vitrine pública de materiais ({TOTAL_MATERIAIS_VITRINE} itens)");
    expect(manager).toContain("No banco — editável na biblioteca abaixo");
    expect(manager).toContain("Só no catálogo do site");
    expect(manager).toContain("Ver na vitrine");
    // Pago na vitrine não ganha href direto no painel (só página/preview superadmin).
    expect(manager).not.toContain("item.href");
  });

  it("página de materiais filtra a vitrine em vez de escondê-la", () => {
    const page = read("app/materiais/page.tsx");
    expect(page).toContain("filtrarMateriaisVitrine({ search: searchQuery, level: selectedLevel, category: selectedCategory }, vitrineItems)");
    expect(page).toContain("<MateriaisVitrine items={vitrineFiltrada} />");
    expect(page).not.toContain("{!filtroAtivo && <MateriaisVitrine />}");
  });
});

describe("contraste do hero marinho (B3)", () => {
  it("kicker sobre marinho usa rosa claro e título de Planos idem", () => {
    const css = read("app/globals.css");
    expect(css).toContain(".on-brand .section-kicker");
    expect(css).toMatch(/\.on-brand \.section-kicker \{\s*color: #FCA5A5;\s*border-left-color: #FCA5A5;/);
    const planos = read("app/planos/page.tsx");
    expect(planos).toContain('<span className="text-[#FCA5A5]"> sem surpresa</span>');
    expect(read("app/cursos/page.tsx")).toContain("text-[#FCA5A5]");
  });
});

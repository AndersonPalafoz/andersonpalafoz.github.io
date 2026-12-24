import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { filtrarMateriaisVitrine, MATERIAIS_VITRINE } from "./materiais-vitrine";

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

  it("filtro de nível casa com faixas da vitrine; categoria exclui a vitrine", () => {
    const a1 = filtrarMateriaisVitrine({ level: "A1" });
    expect(a1.length).toBeGreaterThan(0);
    expect(a1.every((m) => m.nivel.includes("A1"))).toBe(true);
    expect(filtrarMateriaisVitrine({ level: "C2" }).map((m) => m.titulo)).toEqual([
      "Sintaxe Avançada e Subjuntivo",
    ]);
    expect(filtrarMateriaisVitrine({ category: "Worksheets" })).toHaveLength(0);
    expect(filtrarMateriaisVitrine({})).toHaveLength(MATERIAIS_VITRINE.length);
  });

  it("página de materiais filtra a vitrine em vez de escondê-la", () => {
    const page = read("app/materiais/page.tsx");
    expect(page).toContain("filtrarMateriaisVitrine({ search: searchQuery, level: selectedLevel, category: selectedCategory })");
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

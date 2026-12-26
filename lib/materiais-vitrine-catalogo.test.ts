import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  MATERIAIS_VITRINE,
  TITULOS_MATERIAIS_VITRINE,
  linhaSeedDoItem,
  mesclarCatalogoComBanco,
  precoBancoParaVitrine,
  precoVitrineParaBanco,
} from "./materiais-vitrine-catalogo";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("fonte única vitrine × biblioteca (catálogo + banco)", () => {
  it("catálogo segue com os 10 itens e os preços publicados, sem mudança", () => {
    expect(MATERIAIS_VITRINE).toHaveLength(10);
    expect(new Set(TITULOS_MATERIAIS_VITRINE).size).toBe(10);
    expect(MATERIAIS_VITRINE.filter((m) => m.preco).map((m) => [m.titulo, m.preco])).toEqual([
      ["Workbook Present Simple e Rotina", "R$ 19,90"],
      ["Inglês para Entrevistas de Emprego", "R$ 29,90"],
      ["Workbook Past Simple: conte sua história em inglês", "R$ 24,90"],
    ]);
    expect(MATERIAIS_VITRINE.filter((m) => !m.preco)).toHaveLength(7);
  });

  it("sem linha no banco, fallback do catálogo mantém os 10 publicados", () => {
    const items = mesclarCatalogoComBanco([]);
    expect(items).toHaveLength(10);
    expect(items.every((m) => m.fonte === "catalogo")).toBe(true);
    expect(items.map((m) => m.preco)).toEqual(MATERIAIS_VITRINE.map((m) => m.preco));
  });

  it("com linha no banco, categoria/nível/descrição/preço vêm do banco", () => {
    const items = mesclarCatalogoComBanco([
      {
        id: 42,
        title: "Workbook Present Simple e Rotina",
        description: "Descrição editada no gerenciador.",
        category: "Workbooks",
        level: "A2",
        fileUrl: "https://exemplo.invalid/nao-deve-vazar.pdf",
        price: "19.90",
        isPublic: true,
        audience: "aluno",
        kind: "worksheet",
        deletedAt: null,
      },
    ]);
    const item = items.find((m) => m.slug === "workbook-present-simple");
    expect(item?.fonte).toBe("banco");
    expect(item?.materialId).toBe(42);
    expect(item?.nivel).toBe("A2");
    expect(item?.descricao).toBe("Descrição editada no gerenciador.");
    expect(item?.preco).toBe("R$ 19,90");
    // Pago nunca ganha href, mesmo com fileUrl na linha: arquivo não vaza.
    expect(item?.href).toBeUndefined();
    expect(items).toHaveLength(10);
  });

  it("despublicado, na lixeira ou material do professor some da vitrine", () => {
    for (const linha of [
      { title: "Verbos Modais", isPublic: false },
      { title: "Verbos Modais", isPublic: true, deletedAt: new Date() },
      { title: "Verbos Modais", isPublic: true, oculta: true },
      { title: "Verbos Modais", isPublic: true, audience: "professor" },
      { title: "Verbos Modais", isPublic: true, kind: "gabarito" },
    ]) {
      const items = mesclarCatalogoComBanco([linha]);
      expect(items.map((m) => m.titulo)).not.toContain("Verbos Modais");
      expect(items).toHaveLength(9);
    }
  });

  it("seed: pago sem arquivo e não-baixável; gratuito com PDF público", () => {
    for (const item of MATERIAIS_VITRINE) {
      const linha = linhaSeedDoItem(item, 7);
      expect(linha.title).toBe(item.titulo);
      expect(linha.instructorId).toBe(7);
      expect(linha.isPublic).toBe(true);
      expect(linha.audience).toBe("aluno");
      expect(["gabarito", "rubrica", "slides_professor"]).not.toContain(linha.kind);
      if (item.preco) {
        expect(linha.fileUrl).toBeNull();
        expect(linha.downloadable).toBe(false);
        expect(linha.price).toBe(precoVitrineParaBanco(item.preco));
      } else {
        expect(linha.fileUrl).toBe(item.href);
        expect(linha.downloadable).toBe(true);
        expect(linha.price).toBe("0");
      }
    }
    expect(precoVitrineParaBanco("R$ 19,90")).toBe("19.90");
    expect(precoVitrineParaBanco(null)).toBe("0");
    expect(precoBancoParaVitrine("29.90")).toBe("R$ 29,90");
    expect(precoBancoParaVitrine("0")).toBeNull();
  });

  it("API pública exclui a vitrine da biblioteca e devolve o campo vitrine sem arquivo pago", () => {
    const route = read("app/api/materials/route.ts");
    expect(route).toContain("notInArray(materials.title, TITULOS_MATERIAIS_VITRINE)");
    expect(route).toContain("vitrine,");
    expect(route).toContain("precoBancoParaVitrine(row.price) ? null : row.fileUrl");
    expect(route).toContain("oculta: true");
  });

  it("checkout avulso recusa material com preço mas sem arquivo (sem entrega)", () => {
    const checkout = read("app/api/stripe/checkout/route.ts");
    expect(checkout).toContain("if (!material.fileUrl)");
    expect(checkout).toContain("ainda não está disponível para compra pelo site");
  });

  it("seed é dry-run por padrão e aplicar exige confirmação explícita", () => {
    const seed = read("scripts/seed-materiais-vitrine.mts");
    expect(seed).toContain('const apply = process.argv.includes("--apply")');
    expect(seed).toContain("importar os 10 materiais da vitrine para o banco");
    expect(seed).toContain("linhaSeedDoItem");
    // Idempotente por título, sem apagar linha existente.
    expect(seed).not.toContain(".delete(");
  });
});

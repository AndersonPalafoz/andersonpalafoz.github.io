import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");

describe("admin blog page", () => {
  it("identifies articles published in code and offers import before editing", () => {
    expect(page).toContain("Publicado no código");
    expect(page).toContain("Importar e editar");
    expect(page).toContain("importStaticSlug: importingStaticSlug");
    expect(page).toContain("sem duplicar no blog");
  });

  it("keeps functional text at least 16px", () => {
    expect(page).not.toContain("text-sm");
    expect(page).not.toContain("text-xs");
  });
});

describe("admin blog editor improvements", () => {
  it("offers draft, scheduling, markdown tools, image credit and SEO preview", () => {
    for (const text of ["Salvar rascunho", "Agendar artigo", "Formatação Markdown", "Texto alternativo", "Crédito / licença", "Busca e compartilhamento", "Rascunho local recuperado"]) {
      expect(page).toContain(text);
    }
  });
  it("searches content and filters publication state", () => {
    expect(page).toContain("post.content");
    expect(page).toContain("Filtrar por estado");
    expect(page).toContain("Virar rascunho");
    expect(page).toContain("Duplicar");
  });
});

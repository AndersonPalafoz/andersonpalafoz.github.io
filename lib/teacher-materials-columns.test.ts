import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const teacher = readFileSync(new URL("./teacher.ts", import.meta.url), "utf8");

describe("painel do professor — consulta enxuta de materiais", () => {
  it("não pede as colunas da migração de preço de materiais", () => {
    // A relação completa pedia price/stripeProductId/stripePriceId; sem a
    // migração no banco de produção, GET /professor caía inteiro no erro
    // "Não foi possível carregar o conteúdo" (22/12/2026).
    const columnsBlock = teacher.match(/const teacherMaterialColumns = \{[^}]+\}/)?.[0] ?? "";
    expect(columnsBlock).not.toContain("price");
    expect(columnsBlock).not.toContain("stripe");
    for (const field of ["id", "title", "category", "level", "fileUrl", "downloads", "courseId", "updatedAt"]) {
      expect(columnsBlock).toContain(`${field}: true`);
    }
  });

  it("dashboard e lista de materiais usam a consulta enxuta", () => {
    const queries = teacher.match(/db\.query\.materials\.findMany\(\{[^)]*\)/g) ?? [];
    expect(queries).toHaveLength(2);
    for (const query of queries) {
      expect(query).toContain("columns: teacherMaterialColumns");
    }
  });
});

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
const read = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8");
describe("visual homes e cursos (26/12/2026)", () => {
  it("professor sem metade vazia", () => {
    const s = read("app/professor/page.tsx");
    expect(s).not.toContain("xl:grid-cols-1");
    expect(s).toContain("min-[560px]:grid-cols-3");
  });
  it("admin sem selo duplicado e cartões iguais", () => {
    const s = read("app/admin/page.tsx");
    expect(s).not.toContain("Painel do {roleLabel(visibleRole)} —");
    expect(s).toContain("auto-rows-fr");
    expect(s).toContain("[hyphens:none]");
  });
  it("cartão de curso sem duplicação nem Desejos matriculado", () => {
    const s = read("components/course-catalog.tsx");
    expect(s).toContain("{!hasAccess && <span className=\"ml-auto\"><WishlistToggle");
    expect(s).not.toContain('"Gratuito" : "Pago"');
    expect(read("components/course-cover.tsx")).not.toContain("line-clamp-1");
  });
  it("catálogo de cursos antes de objetivo e níveis", () => {
    const s = read("app/cursos/page.tsx");
    expect(s.indexOf('id="formatos"')).toBeLessThan(s.indexOf("Objetivo e método"));
    expect(s.indexOf('id="formatos"')).toBeLessThan(s.indexOf('id="trilhas"'));
  });
});

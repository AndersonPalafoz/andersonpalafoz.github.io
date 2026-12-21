import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("sitemap dinâmico", () => {
  it("inclui rotas públicas e conteúdo publicado, sem áreas privadas", () => {
    const sitemap = read("app/sitemap.ts");
    expect(sitemap).toContain('path: "/planos"');
    expect(sitemap).toContain("/blog/${encodeURIComponent(article.slug)}");
    expect(sitemap).toContain("/materiais/${material.id}");
    expect(sitemap).toContain("/cursos/${course.id}");
    expect(sitemap).not.toContain("/admin");
    expect(sitemap).not.toContain("/dashboard");
    expect(sitemap).not.toContain('path: "/privacidade"');
    expect(sitemap).not.toContain('path: "/depoimentos"');
    expect(sitemap).toContain("Promise.allSettled");
  });
});

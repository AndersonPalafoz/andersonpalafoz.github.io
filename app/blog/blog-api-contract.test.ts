import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("Blog API Contract", () => {
  it("returns an articles envelope matching frontend expectations", () => {
    const routeSource = readFileSync(join(process.cwd(), "app/api/articles/route.ts"), "utf8");
    const pageSource = readFileSync(join(process.cwd(), "app/blog/[slug]/page.tsx"), "utf8");

    expect(routeSource).toContain("getPublicArticles(100)");
    expect(routeSource).toContain("{ articles }");
    expect(routeSource).toContain("getPublicArticleBySlug(slug)");
    // Artigo direto no servidor: a página não busca mais o envelope da API.
    expect(pageSource).toContain("getPublicArticleBySlug(slug)");
    expect(pageSource).not.toContain("data.article");
  });
});

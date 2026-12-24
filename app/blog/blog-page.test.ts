import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (relativePath: string) => readFileSync(join(process.cwd(), relativePath), "utf8");

describe("Public blog usability contract", () => {
  it("uses only published real articles and exposes the unavailable state", () => {
    const page = read("app/blog/page.tsx");
    expect(page).toContain("getPublicArticles");
    expect(page).toContain("article.published");
    expect(page).toContain("Conteúdo temporariamente indisponível");
  });

  it("provides functional search, category filters and accessible empty-state controls", () => {
    const browser = read("components/blog-browser.tsx");
    expect(browser).toContain('type="search"');
    expect(browser).toContain("aria-pressed");
    expect(browser).toContain("aria-live");
    expect(browser).toContain("Limpar filtros");
    expect(browser).toContain("Carregar mais");
    expect(browser).toContain("Carregando...");
    expect(browser).toContain("visibleCount");
    expect(browser).toContain("/blog/${article.slug}");
  });

  it("sends only article summaries to the client browser", () => {
    const page = read("app/blog/page.tsx");
    const browser = read("components/blog-browser.tsx");
    expect(page).toContain("summarizeArticle(stripBlogLevelMarker(article.content");
    expect(browser).toContain("article.excerpt");
    expect(browser).not.toContain("article.content");
  });

  it("keeps the public CTA actionable instead of displaying a non-persisted newsletter form", () => {
    const page = read("app/blog/page.tsx");
    expect(page).toContain("/contato");
    expect(page).not.toContain("Inscrever");
  });
});

describe("Blog editorial visual contract (23/12/2026)", () => {
  it("uses typographic brand covers instead of generic imagery", () => {
    const cover = read("components/blog-cover.tsx");
    const browser = read("components/blog-browser.tsx");
    expect(cover).toContain("#0B1F3A");
    expect(cover).toContain("#B5121B");
    expect(cover).toContain("past-simple-conte-sua-historia");
    expect(browser).toContain("BlogCover");
    expect(browser).toContain("Índice do caderno");
    expect(browser).toContain("categoryCounts");
    expect(browser).toContain('role="progressbar"');
  });

  it("post page has cover, table of contents and editorial body, no generic prose", () => {
    const post = read("app/blog/[slug]/page.tsx");
    const markdown = read("components/blog-markdown-content.tsx");
    const globals = read("app/globals.css");
    expect(post).toContain("BlogCover");
    expect(post).toContain("Neste artigo");
    expect(post).not.toContain("prose-stone");
    expect(markdown).toContain("articleHeadings");
    expect(globals).toContain(".blog-article-body");
  });
});

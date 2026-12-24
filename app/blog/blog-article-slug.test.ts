import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

const read = (relativePath: string) => readFileSync(join(process.cwd(), relativePath), "utf8");

describe("Blog individual article route contract", () => {
  it("artigo direto no servidor: sem use client, sem fetch de artigo, 404 real", () => {
    const page = read("app/blog/[slug]/page.tsx");
    expect(page).not.toContain('"use client"');
    expect(page).not.toContain('fetch("/api/articles?slug=');
    expect(page).not.toContain("Carregando artigo...");
    expect(page).toContain("params");
    expect(page).toContain("getPublicArticleBySlug");
    expect(page).toContain("notFound");
    expect(page).toContain("Breadcrumbs");
    expect(page).toContain("BlogArticleBody");
    expect(page).toContain("BlogArticleComments");
    expect(page).toContain("export const revalidate = 300");
  });

  it("corpo no servidor sem jsdom, HTML cru escapado e sumário compartilhado", () => {
    const body = read("components/blog-article-body.tsx");
    expect(body).not.toContain('"use client"');
    expect(body).toContain("renderBlogMarkdownOnServer");
    expect(body).not.toContain("isomorphic-dompurify");
    expect(read("lib/blog-markdown-server.ts")).toContain("escapeHtml");
    const text = read("lib/blog-text.ts");
    expect(text).toContain("export function headingId");
    expect(text).toContain("export function articleHeadings");
    const content = read("lib/public-content.ts");
    expect(content).toContain("cache(async (slug: string)");
  });

  it("ilha de comentários busca só comentários e mantém formulário/avaliações", () => {
    const island = read("components/blog-article-comments.tsx");
    expect(island).toContain('"use client"');
    expect(island).toContain("handleCommentSubmit");
    expect(island).toContain("Avaliações e Comentários");
    expect(island).toContain("/comments`");
    expect(island).not.toContain("/api/articles?slug=");
    // Botão Entrar com toque de 44px.
    expect(island).toContain("inline-flex min-h-11 items-center rounded-lg bg-primary");
  });

  it("breadcrumb legível: fonte 16 e toque 44", () => {
    const breadcrumbs = read("components/breadcrumbs.tsx");
    expect(breadcrumbs).toContain("text-base");
    expect(breadcrumbs).not.toContain("text-sm");
    expect(breadcrumbs).toContain("inline-flex min-h-11");
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getPublicArticles: vi.fn(), getPublicArticleBySlug: vi.fn() }));

vi.mock("@/lib/public-content", () => ({
  getPublicArticles: mocks.getPublicArticles,
  getPublicArticleBySlug: mocks.getPublicArticleBySlug,
}));

import { GET } from "./route";

const request = (path = "/api/articles") => new Request(`https://example.test${path}`);

describe("GET /api/articles", () => {
  beforeEach(() => {
    mocks.getPublicArticles.mockReset();
    mocks.getPublicArticleBySlug.mockReset();
  });

  it("returns published articles without full content in the listing", async () => {
    const articles = [{ id: 1, title: "Artigo publicado", content: "texto longo", published: new Date() }];
    mocks.getPublicArticles.mockResolvedValue({ articles, available: true });

    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, s-maxage=300, stale-while-revalidate=600");
    await expect(response.json()).resolves.toEqual({
      articles: [{ id: 1, title: "Artigo publicado", level: null, published: articles[0].published.toISOString() }],
    });
    expect(mocks.getPublicArticles).toHaveBeenCalledWith(100);
  });

  it("returns one complete article by slug", async () => {
    const article = { id: 2, slug: "artigo-completo", title: "Completo", content: "texto inteiro" };
    mocks.getPublicArticleBySlug.mockResolvedValue({ article, available: true });

    const response = await GET(request("/api/articles?slug=artigo-completo"));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=300");
    await expect(response.json()).resolves.toEqual({ article: { ...article, level: null } });
    expect(mocks.getPublicArticleBySlug).toHaveBeenCalledWith("artigo-completo");
    expect(mocks.getPublicArticles).not.toHaveBeenCalled();
  });

  it("rejects an invalid slug without querying content", async () => {
    const response = await GET(request("/api/articles?slug=..%2Fsegredo"));

    expect(response.status).toBe(404);
    expect(mocks.getPublicArticleBySlug).not.toHaveBeenCalled();
    expect(mocks.getPublicArticles).not.toHaveBeenCalled();
  });

  it("does not return a misleading empty success response when content is unavailable", async () => {
    mocks.getPublicArticles.mockResolvedValue({ articles: [], available: false });

    const response = await GET(request());

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: "Conteúdo temporariamente indisponível.",
    });
  });
});

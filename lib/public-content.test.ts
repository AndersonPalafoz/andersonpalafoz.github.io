import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findArticles: vi.fn(),
  findArticle: vi.fn(),
  findMaterials: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    query: {
      articles: { findMany: mocks.findArticles, findFirst: mocks.findArticle },
      materials: { findMany: mocks.findMaterials },
    },
  },
}));

import { getPublicArticleBySlug, getPublicArticles, getPublicMaterials } from "./public-content";
import { STATIC_ARTICLES } from "./blog-static-post";

describe("public content queries", () => {
  beforeEach(() => {
    mocks.findArticles.mockReset();
    mocks.findArticle.mockReset();
    mocks.findMaterials.mockReset();
    vi.spyOn(console, "info").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("merges database articles with the static editorial article", async () => {
    const articles = [{ id: 1, slug: "pronuncia", title: "Pronúncia", published: new Date() }];
    mocks.findArticles.mockResolvedValue(articles);

    const result = await getPublicArticles(3);
    expect(result.available).toBe(true);
    expect(result.articles).toContainEqual(articles[0]);
    expect(result.articles).toContainEqual(STATIC_ARTICLES[0]);
    expect(result.articles.length).toBeLessThanOrEqual(3);
    expect(mocks.findArticles).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 3, where: expect.anything(), orderBy: expect.anything() }),
    );
  });

  it("falls back to the static article when the article query fails", async () => {
    mocks.findArticles.mockRejectedValue(new Error("connection timeout"));

    await expect(getPublicArticles()).resolves.toEqual({
      articles: STATIC_ARTICLES,
      available: true,
    });
  });

  it("returns a published database article by slug", async () => {
    const article = { id: 9, slug: "artigo", title: "Artigo", content: "Texto" };
    mocks.findArticle.mockResolvedValue(article);

    await expect(getPublicArticleBySlug("artigo")).resolves.toEqual({ article, available: true });
    expect(mocks.findArticle).toHaveBeenCalledOnce();
  });

  it("keeps the static editorial article reachable by slug", async () => {
    mocks.findArticle.mockResolvedValue(undefined);

    await expect(getPublicArticleBySlug(STATIC_ARTICLES[0].slug)).resolves.toEqual({
      article: STATIC_ARTICLES[0],
      available: true,
    });
  });

  it("returns material data from the public-only query", async () => {
    const materials = [{ id: 1, title: "Worksheet A1", level: "A1" }];
    mocks.findMaterials.mockResolvedValue(materials);

    await expect(getPublicMaterials(3)).resolves.toEqual({
      materials,
      available: true,
    });
    expect(mocks.findMaterials).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 3, where: expect.anything(), orderBy: expect.anything() }),
    );
  });

  it("returns an empty collection when the material query fails", async () => {
    mocks.findMaterials.mockRejectedValue(new Error("connection timeout"));

    await expect(getPublicMaterials()).resolves.toEqual({
      materials: [],
      available: false,
    });
  });
});

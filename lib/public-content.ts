import { cache } from "react";
import { and, desc, eq, isNotNull, isNull, lte } from "drizzle-orm";
import { articles, materials } from "@/drizzle/schema";
import { db } from "./db";
import { STATIC_ARTICLES } from "./blog-static-post";

export async function getPublicArticles(limit?: number) {
  try {
    const publishedBefore = new Date();
    const rows = await db.query.articles.findMany({
      where: and(
        isNull(articles.deletedAt),
        isNotNull(articles.published),
        lte(articles.published, publishedBefore),
      ),
      orderBy: desc(articles.published),
      ...(limit ? { limit } : {}),
    });

    // O artigo editorial estático continua publicado ao lado dos artigos do
    // banco; se o admin do blog publicar o mesmo slug, a versão do banco prevalece.
    const databaseSlugs = new Set(rows.map((article) => article.slug));
    const displayedArticles = [
      ...rows,
      ...STATIC_ARTICLES.filter((article) => !databaseSlugs.has(article.slug)),
    ].sort((a, b) => new Date(b.published ?? 0).getTime() - new Date(a.published ?? 0).getTime());
    return {
      articles: limit ? displayedArticles.slice(0, limit) : displayedArticles,
      available: true as const,
    };
  } catch (error) {
    console.info("Public articles are temporarily unavailable:", error);

    return {
      articles: limit ? STATIC_ARTICLES.slice(0, limit) : STATIC_ARTICLES,
      available: true as const,
    };
  }
}

export async function getPublicMaterials(limit?: number) {
  try {
    const rows = await db.query.materials.findMany({
      where: and(eq(materials.isPublic, true), isNull(materials.deletedAt)),
      orderBy: desc(materials.createdAt),
      ...(limit ? { limit } : {}),
    });

    return {
      materials: rows,
      available: true as const,
    };
  } catch (error) {
    console.info("Public materials are temporarily unavailable:", error);

    return {
      materials: [],
      available: false as const,
    };
  }
}

// cache(): layout (metadata + JSON-LD) e página compartilham 1 consulta
// por requisição ao renderizar o artigo direto no servidor.
export const getPublicArticleBySlug = cache(async (slug: string) => {
  const fallback = STATIC_ARTICLES.find((article) => article.slug === slug) ?? null;
  try {
    const publishedBefore = new Date();
    const article = await db.query.articles.findFirst({
      where: and(
        eq(articles.slug, slug),
        isNull(articles.deletedAt),
        isNotNull(articles.published),
        lte(articles.published, publishedBefore),
      ),
    });
    return { article: article ?? fallback, available: true as const };
  } catch (error) {
    console.info("Public article is temporarily unavailable:", error);
    return { article: fallback, available: true as const };
  }
});

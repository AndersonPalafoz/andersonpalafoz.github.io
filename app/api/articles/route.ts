import { NextResponse } from "next/server";
import { getPublicArticleBySlug, getPublicArticles } from "@/lib/public-content";
import { parseBlogLevel, stripBlogLevelMarker } from "@/lib/blog-level";

const PUBLIC_CACHE = "public, s-maxage=300, stale-while-revalidate=600";

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("slug")?.trim();

  if (slug) {
    if (slug.length > 160 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug)) {
      return NextResponse.json({ error: "Artigo não encontrado." }, { status: 404 });
    }
    const { article, available } = await getPublicArticleBySlug(slug);
    if (!available) {
      return NextResponse.json(
        { error: "Conteúdo temporariamente indisponível." },
        { status: 503 },
      );
    }
    if (!article) {
      return NextResponse.json({ error: "Artigo não encontrado." }, { status: 404 });
    }
    return NextResponse.json(
      {
        article: {
          ...article,
          level: parseBlogLevel(article.content, (article as { level?: string }).level),
          content: stripBlogLevelMarker(article.content ?? ""),
        },
      },
      { headers: { "Cache-Control": PUBLIC_CACHE } },
    );
  }

  const { articles: rows, available } = await getPublicArticles(100);
  if (!available) {
    return NextResponse.json(
      { error: "Conteúdo temporariamente indisponível." },
      { status: 503 },
    );
  }

  // A listagem não precisa do texto inteiro; o artigo completo vem por slug.
  const articles = rows.map(({ content, ...article }) => ({ ...article, level: parseBlogLevel(content, (article as { level?: string }).level) }));
  return NextResponse.json(
    { articles },
    { headers: { "Cache-Control": PUBLIC_CACHE } },
  );
}

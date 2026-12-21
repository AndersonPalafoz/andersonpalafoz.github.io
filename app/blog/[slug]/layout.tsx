import type { Metadata } from "next";
import { stripMarkdown } from "@/lib/blog-text";
import { getPublicArticleBySlug } from "@/lib/public-content";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    // Metadata é pública: nunca usar a consulta interna, que enxerga rascunho
    // e artigo excluído. Só artigo publicado (ou a reserva estática) entra.
    const { article } = await getPublicArticleBySlug(slug);
    if (article?.title) {
      const description = stripMarkdown(article.content).slice(0, 160) || "Artigo do blog de Anderson Palafoz.";
      const canonical = `/blog/${encodeURIComponent(article.slug)}`;
      return {
        title: `${article.title} | Anderson Palafoz`,
        description,
        alternates: { canonical },
        openGraph: {
          type: "article",
          locale: "pt_BR",
          url: canonical,
          title: article.title,
          description,
          publishedTime: article.published ? new Date(article.published).toISOString() : undefined,
        },
        twitter: {
          card: "summary",
          title: article.title,
          description,
        },
      };
    }
  } catch (error) {
    console.error("BlogArticle generateMetadata: failed to load article", error);
  }
  return {
    title: "Blog | Anderson Palafoz",
    robots: { index: false, follow: false },
  };
}

export default function BlogArticleLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

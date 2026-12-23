import type { Metadata } from "next";
import { stripMarkdown } from "@/lib/blog-text";
import { getPublicArticleBySlug } from "@/lib/public-content";
import { breadcrumbSchema, SITE_URL } from "@/lib/seo";
import { safeJsonLd } from "@/lib/json-ld";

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

export default async function BlogArticleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { article } = await getPublicArticleBySlug(slug).catch(() => ({ article: null }));
  if (!article?.title) return <>{children}</>;
  const canonical = `/blog/${encodeURIComponent(article.slug)}`;
  const description = stripMarkdown(article.content).slice(0, 160) || "Artigo do blog de Anderson Palafoz.";
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        headline: article.title,
        description,
        inLanguage: "pt-BR",
        mainEntityOfPage: `${SITE_URL}${canonical}`,
        author: { "@type": "Person", name: "Anderson Bacelar Palafoz", url: `${SITE_URL}/sobre` },
        publisher: { "@type": "Person", name: "Anderson Bacelar Palafoz" },
        ...(article.published ? { datePublished: new Date(article.published).toISOString() } : {}),
        ...(article.updatedAt ? { dateModified: new Date(article.updatedAt).toISOString() } : {}),
      },
      breadcrumbSchema([
        { name: "Início", path: "/" },
        { name: "Blog", path: "/blog" },
        { name: article.title, path: canonical },
      ]),
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      {children}
    </>
  );
}

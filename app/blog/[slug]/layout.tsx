import type { Metadata } from "next";
import { getArticleBySlug } from "@/lib/db";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const article = await getArticleBySlug(slug);
    if (article?.title) {
      return {
        title: `${article.title} | Anderson Palafoz`,
        description: article.content ? article.content.replace(/[#*_`>\[\]()]/g, "").slice(0, 160) : "Artigo do blog de Anderson Palafoz.",
      };
    }
  } catch (error) {
    console.error("BlogArticle generateMetadata: failed to load article", error);
  }
  return { title: "Blog | Anderson Palafoz" };
}

export default function BlogArticleLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

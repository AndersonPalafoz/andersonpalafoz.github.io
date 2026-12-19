import { cookies } from "next/headers";
import { HomepageContentHighlights } from "@/components/homepage-content-highlights";
import { HomepageExperience } from "@/components/homepage-experience";
import { getPublicArticles, getPublicMaterials } from "@/lib/public-content";
import { getCmsContent } from "@/lib/public-cms";

export const metadata = {
  title: "Professor de Inglês em Salvador e Online | Anderson Palafoz",
  description: "Aulas de inglês do A1 ao B2 com professor licenciado pela UFBA: individual online, presencial em Salvador e turma online. Teste de nível e experimental gratuitos.",
  alternates: { canonical: "/" },
};

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [cookieStore, cmsHeroTitle, publicArticles, publicMaterials] = await Promise.all([
    cookies(),
    getCmsContent("home", "hero_title", "Inglês com estrutura, conversa e acompanhamento de perto."),
    getPublicArticles(3),
    getPublicMaterials(3),
  ]);
  const heroTitle = cmsHeroTitle.trim() || "Inglês com estrutura, conversa e acompanhamento de perto.";
  const showCookieNotice = !cookieStore.get("site-cookie-consent")?.value;
  const articles = publicArticles.articles.map((article) => ({
    title: article.title,
    slug: article.slug,
    category: article.category,
    published: new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Bahia" }).format(article.published!),
    readingTime: article.readingTime,
    excerpt: article.content?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160) ?? "",
  }));
  const materials = publicMaterials.materials.map(({ id, title, description, category, level }) => ({
    id,
    title,
    description,
    category,
    level,
  }));

  return (
    <HomepageExperience showCookieNotice={showCookieNotice} heroTitle={heroTitle}>
      <HomepageContentHighlights articles={articles} materials={materials} />
    </HomepageExperience>
  );
}

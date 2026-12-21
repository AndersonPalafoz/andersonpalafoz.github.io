import { HomepageContentHighlights } from "@/components/homepage-content-highlights";
import { HomepageExperience } from "@/components/homepage-experience";
import { capaFrases, capaGuia, capaWorkbook } from "@/components/materiais-capas";
import { getPublicArticles, getPublicMaterials } from "@/lib/public-content";
import { getCmsContent } from "@/lib/public-cms";

export const metadata = {
  title: "Professor de Inglês em Salvador e Online | Anderson Palafoz",
  description: "Aulas de inglês do A1 ao B2 com professor licenciado pela UFBA: individual online, presencial em Salvador e turma online. Teste de nível e experimental gratuitos.",
  alternates: { canonical: "/" },
};

export const revalidate = 300;

export default async function HomePage() {
  const [cmsHeroEyebrow, cmsHeroTitle, cmsHeroSubtitle, publicArticles, publicMaterials] = await Promise.all([
    getCmsContent("home", "hero_eyebrow", "Aulas de inglês com Anderson Palafoz"),
    getCmsContent("home", "hero_title", "Inglês com estrutura, conversa e acompanhamento de perto."),
    getCmsContent("home", "hero_subtitle", "Sou professor de inglês em Salvador. Dou aula do A1 ao B2, com material que eu mesmo escrevo, e acompanho cada aluno de perto."),
    getPublicArticles(3),
    getPublicMaterials(3),
  ]);
  const heroTitle = cmsHeroTitle.trim() || "Inglês com estrutura, conversa e acompanhamento de perto.";
  const heroEyebrow = cmsHeroEyebrow.trim() || "Aulas de inglês com Anderson Palafoz";
  const heroSubtitle = cmsHeroSubtitle.trim() || "Sou professor de inglês em Salvador. Dou aula do A1 ao B2, com material que eu mesmo escrevo, e acompanho cada aluno de perto.";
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
  // Capas reais da vitrine de materiais, importadas só no servidor e
  // passadas como props: o componente cliente não importa os base64.
  // Mesmo com o banco vazio, as capas aparecem e levam para /materiais.
  const covers = [
    { title: "Guia de Sobrevivência em Inglês", level: "A1", cover: capaGuia },
    { title: "50 Frases para o Dia a Dia", level: "A1–A2", cover: capaFrases },
    { title: "Workbook Present Simple e Rotina", level: "A1–A2", cover: capaWorkbook },
  ];

  return (
    <HomepageExperience heroTitle={heroTitle} heroEyebrow={heroEyebrow} heroSubtitle={heroSubtitle}>
      <HomepageContentHighlights covers={covers} articles={articles} materials={materials} />
    </HomepageExperience>
  );
}

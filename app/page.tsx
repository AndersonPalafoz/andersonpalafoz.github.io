import { HomepageContentHighlights } from "@/components/homepage-content-highlights";
import { HomepageExperience } from "@/components/homepage-experience";
import { MATERIAL_COVER_URLS } from "@/lib/material-covers";
import { getPublicArticles, getPublicMaterials } from "@/lib/public-content";

export const metadata = {
  title: "Professor de Inglês em Salvador e Online | Anderson Palafoz",
  description: "Aulas de inglês do A1 ao B2 com professor licenciado pela UFBA: individual online, presencial em Salvador e turma online. Teste de nível e experimental gratuitos.",
  alternates: { canonical: "/" },
};

export const revalidate = 300;

export default async function HomePage() {
  const [publicArticles, publicMaterials] = await Promise.all([
    getPublicArticles(3),
    getPublicMaterials(3),
  ]);
  const heroTitle = "Inglês com estrutura, conversa e acompanhamento de perto.";
  const heroEyebrow = "Anderson Palafoz · Professor de Inglês";
  const heroSubtitle = "Sou o Anderson, professor de inglês licenciado pela UFBA, em Salvador. Dou aula do A1 ao B2, com material que eu mesmo escrevo: você fala inglês em toda aula, não só estuda regra. Quer ser meu aluno? Fale comigo!";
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
  // Capas reais da vitrine por URL com cache imutável: nenhum base64
  // entra no HTML da home nem no JS do cliente (performance no A14).
  // Mesmo com o banco vazio, as capas aparecem e levam para /materiais.
  const covers = [
    { title: "Guia de Sobrevivência em Inglês", level: "A1", cover: MATERIAL_COVER_URLS.guiaSobrevivencia },
    { title: "50 Frases para o Dia a Dia", level: "A1–A2", cover: MATERIAL_COVER_URLS.frasesDiaADia },
    { title: "Workbook Present Simple e Rotina", level: "A1–A2", cover: MATERIAL_COVER_URLS.workbookPresentSimple },
  ];

  return (
    <HomepageExperience heroTitle={heroTitle} heroEyebrow={heroEyebrow} heroSubtitle={heroSubtitle}>
      <HomepageContentHighlights covers={covers} articles={articles} materials={materials} />
    </HomepageExperience>
  );
}

import type { MetadataRoute } from "next";
import { getCourses } from "@/lib/db";
import { isLearnerVisibleCourse } from "@/lib/course-visibility";
import { getPublicArticles, getPublicMaterials } from "@/lib/public-content";
import { MATERIAIS_VITRINE_SLUGS } from "@/lib/materiais-vitrine-slugs";

export const revalidate = 3600;

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXTAUTH_URL || "https://andersonpalafoz.vercel.app").replace(/\/$/, "");

const STATIC_ROUTES: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]; lastModified?: string }> = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/sobre", priority: 0.9, changeFrequency: "monthly" },
  { path: "/cursos", priority: 0.9, changeFrequency: "weekly" },
  { path: "/planos", priority: 0.9, changeFrequency: "monthly" },
  { path: "/objetivos/trabalho-e-entrevista", priority: 0.8, changeFrequency: "monthly" },
  { path: "/objetivos/viagem-e-conversacao", priority: 0.8, changeFrequency: "monthly" },
  { path: "/objetivos/jovens-e-reforco-escolar", priority: 0.8, changeFrequency: "monthly" },
  { path: "/objetivos/comecar-do-zero", priority: 0.8, changeFrequency: "monthly" },
  { path: "/salvador", priority: 0.85, changeFrequency: "monthly" },
  { path: "/niveis", priority: 0.8, changeFrequency: "monthly" },
  { path: "/materiais", priority: 0.8, changeFrequency: "weekly" },
  { path: "/blog", priority: 0.8, changeFrequency: "weekly" },
  { path: "/teste-de-nivel", priority: 0.8, changeFrequency: "monthly" },
  { path: "/praticar/gramatica", priority: 0.7, changeFrequency: "monthly" },
  { path: "/aula-experimental", priority: 0.85, changeFrequency: "monthly" },
  { path: "/contato", priority: 0.7, changeFrequency: "monthly" },
  { path: "/faq", priority: 0.7, changeFrequency: "monthly" },
  { path: "/politica-privacidade", priority: 0.5, changeFrequency: "monthly" },
  { path: "/termos", priority: 0.4, changeFrequency: "monthly" },
  { path: "/acessibilidade", priority: 0.4, changeFrequency: "monthly" },
  { path: "/autoria-e-ia", priority: 0.4, changeFrequency: "monthly" },
];

function validDate(value: Date | string | null | undefined): Date | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${BASE_URL}${route.path === "/" ? "/" : route.path}`,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
    lastModified: validDate(route.lastModified),
  }));

  // Vitrine estática: página própria por material (B10).
  for (const slug of MATERIAIS_VITRINE_SLUGS) {
    entries.push({
      url: `${BASE_URL}/materiais/vitrine/${slug}`,
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }

  const [articlesResult, materialsResult, coursesResult] = await Promise.allSettled([
    getPublicArticles(),
    getPublicMaterials(),
    getCourses(),
  ]);

  if (articlesResult.status === "rejected") {
    // Falha não some em silêncio (B10): sitemap parcial fica registrado.
    console.error("Sitemap: falha ao carregar artigos", articlesResult.reason);
  }
  if (articlesResult.status === "fulfilled") {
    for (const article of articlesResult.value.articles) {
      if (!article.published || !article.slug) continue;
      entries.push({
        url: `${BASE_URL}/blog/${encodeURIComponent(article.slug)}`,
        lastModified: validDate(article.updatedAt ?? article.published),
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  }

  if (materialsResult.status === "rejected") {
    // Falha não some em silêncio (B10): sitemap parcial fica registrado.
    console.error("Sitemap: falha ao carregar materiais", materialsResult.reason);
  }
  if (materialsResult.status === "fulfilled") {
    for (const material of materialsResult.value.materials) {
      entries.push({
        url: `${BASE_URL}/materiais/${material.id}`,
        lastModified: validDate(material.updatedAt ?? material.createdAt),
        changeFrequency: "monthly",
        priority: 0.6,
      });
    }
  }

  if (coursesResult.status === "rejected") {
    // Falha não some em silêncio (B10): sitemap parcial fica registrado.
    console.error("Sitemap: falha ao carregar cursos", coursesResult.reason);
  }
  if (coursesResult.status === "fulfilled") {
    for (const course of coursesResult.value) {
      if (Number(course.courseType) === 4 || course.category === "Curso Externo / Avulso" || !isLearnerVisibleCourse(course)) continue;
      entries.push({
        url: `${BASE_URL}/cursos/${course.id}`,
        lastModified: validDate(course.updatedAt ?? course.createdAt),
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  }

  // Sem duplicatas se o banco devolver o mesmo slug/id duas vezes.
  return [...new Map(entries.map((entry) => [entry.url, entry])).values()];
}

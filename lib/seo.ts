import type { Metadata } from "next";
import { BRAND_ASSETS } from "@/lib/brand-assets";

export const SITE_URL = "https://andersonpalafoz.vercel.app";

/** Perfis públicos verificáveis de Anderson Palafoz. */
export const LATTES_URL = "http://lattes.cnpq.br/9659285158215541";
export const LINKEDIN_URL = "https://www.linkedin.com/in/andersonpalafoz/";

/** Metadata pública completa (canonical + OpenGraph + Twitter) a partir de título/descrição/rota. */
export function publicMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title,
    description,
    authors: [{ name: "Anderson Palafoz", url: `${SITE_URL}/sobre` }],
    creator: "Anderson Palafoz",
    publisher: "Anderson Palafoz",
    robots: { index: true, follow: true },
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: path,
      siteName: "Anderson Palafoz",
      title,
      description,
      images: [{ url: BRAND_ASSETS.og, width: 1200, height: 630, alt: "Anderson Palafoz — Professor de Inglês" }],
    },
    twitter: { card: "summary_large_image", title, description, images: [BRAND_ASSETS.og] },
  };
}

export function breadcrumbSchema(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}

/** FAQPage a partir das mesmas perguntas/respostas exibidas na página. */
export function faqPageSchema(items: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

/**
 * Person de Anderson Palafoz: só fatos profissionais verificáveis
 * (licenciatura UFBA, Salvador, perfis públicos). Sem avaliação,
 * sem número de alunos e sem vínculo atual com o PROFICI.
 */
export function andersonPersonSchema() {
  return {
    "@type": "Person",
    "@id": `${SITE_URL}/sobre#anderson-palafoz`,
    name: "Anderson Bacelar Palafoz",
    jobTitle: "Professor de inglês",
    description:
      "Professor de inglês licenciado em Letras com Inglês pela UFBA, em Salvador. Aulas do A1 ao B2, online e presencial individual; também leciona no SIMAL e na MegaWorks.",
    alumniOf: { "@type": "CollegeOrUniversity", name: "Universidade Federal da Bahia (UFBA)" },
    knowsLanguage: ["pt-BR", "en"],
    knowsAbout: ["Ensino de inglês", "Linguística Aplicada", "Morfologia e sintaxe"],
    homeLocation: { "@type": "City", name: "Salvador", address: { "@type": "PostalAddress", addressLocality: "Salvador", addressRegion: "BA", addressCountry: "BR" } },
    url: `${SITE_URL}/sobre`,
    sameAs: [
      LATTES_URL,
      LINKEDIN_URL,
      "https://instagram.com/andersonpalafoz",
      "https://www.threads.net/@andersonpalafoz",
      "https://www.facebook.com/APalafoz/",
    ],
  };
}

/**
 * Service das aulas próprias com os preços já publicados no site
 * (individual online R$ 75/h, presencial em Salvador R$ 100/h,
 * turma online R$ 450/mês). Nenhum preço novo, nenhuma avaliação.
 */
export function englishLessonsServiceSchema({ name, description, path }: { name: string; description: string; path: string }) {
  return {
    "@type": "Service",
    name,
    description,
    serviceType: "Aulas de inglês do A1 ao B2",
    url: `${SITE_URL}${path}`,
    provider: {
      "@type": "Person",
      "@id": `${SITE_URL}/sobre#anderson-palafoz`,
      name: "Anderson Palafoz",
      jobTitle: "Professor de inglês",
      telephone: "+55-71-99122-2257",
      url: `${SITE_URL}/sobre`,
      sameAs: [LATTES_URL, LINKEDIN_URL],
    },
    areaServed: ["Salvador", "Brasil (online)"],
    makesOffer: [
      { "@type": "Offer", name: "Aula individual online de inglês (1 hora)", price: "75.00", priceCurrency: "BRL", url: `${SITE_URL}/planos` },
      { "@type": "Offer", name: "Aula individual presencial de inglês em Salvador (1 hora)", price: "100.00", priceCurrency: "BRL", url: `${SITE_URL}/planos` },
      { "@type": "Offer", name: "Turma online de inglês (mensalidade, máximo 8 alunos)", price: "450.00", priceCurrency: "BRL", url: `${SITE_URL}/planos` },
    ],
  };
}

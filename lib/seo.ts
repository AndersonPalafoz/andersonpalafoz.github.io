import type { Metadata } from "next";
import { BRAND_ASSETS } from "@/lib/brand-assets";

export const SITE_URL = "https://andersonpalafoz.vercel.app";

/** Metadata pública completa (canonical + OpenGraph + Twitter) a partir de título/descrição/rota. */
export function publicMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: path,
      siteName: "Anderson Palafoz",
      title,
      description,
      images: [{ url: BRAND_ASSETS.horizontal, width: 1511, height: 506, alt: "Anderson Palafoz — Professor de Inglês" }],
    },
    twitter: { card: "summary_large_image", title, description, images: [BRAND_ASSETS.horizontal] },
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

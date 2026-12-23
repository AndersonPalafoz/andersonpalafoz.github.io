"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";
import { track } from "@vercel/analytics";

export type HomepageMaterialPreview = {
  id: number;
  title: string;
  description: string | null;
  category: string;
  level: string;
};

export type HomepageArticlePreview = {
  title: string;
  slug: string;
  category: string | null;
  published: string;
  readingTime: number;
  excerpt: string;
};

export type HomepageMaterialCover = {
  title: string;
  level: string;
  cover: string;
};

export function HomepageContentHighlights({
  covers,
  materials,
  articles,
}: {
  covers: HomepageMaterialCover[];
  materials: HomepageMaterialPreview[];
  articles: HomepageArticlePreview[];
}) {
  return (
    <section
      aria-labelledby="homepage-content-title"
      className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12"
    >
      <div className="mb-8 max-w-2xl">
        <p className="section-kicker mb-3">Explore e pratique</p>
        <h2
          id="homepage-content-title"
          className="text-3xl font-black tracking-tight text-[#0B1F3A] dark:text-[#F3F4F6] sm:text-4xl"
        >
          Materiais e artigos para avançar no seu ritmo.
        </h2>
        <p className="mt-3 text-base leading-7 text-muted-foreground">
          Conteúdo que eu mesmo escrevo para você estudar com autonomia e encontrar o próximo passo.
        </p>
      </div>

      <div className={`grid gap-10 ${articles.length > 0 ? "lg:grid-cols-2" : ""}`}>
        <section aria-labelledby="homepage-materials-title">
          <div className="mb-4 flex items-end justify-between gap-4">
            <h3 id="homepage-materials-title" className="text-xl font-black text-[#0B1F3A] dark:text-[#F3F4F6]">
              Materiais para praticar
            </h3>
            <Link
              href="/materiais"
              onClick={() => track("homepage_cta_click", { action: "materials", placement: "content-highlights" })}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-base font-bold text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:bg-primary/15"
            >
              Ver todos <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <ul className="grid gap-4 sm:grid-cols-3">
            {covers.map((item) => (
              <li key={item.title}>
                <Link
                  href="/materiais"
                  onClick={() => track("homepage_cta_click", { action: "material-cover", placement: "content-highlights" })}
                  className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Image
                    src={item.cover}
                    alt={`Capa ilustrada de ${item.title}`}
                    width={900}
                    height={300}
                    sizes="(max-width: 639px) calc(100vw - 40px), (max-width: 1023px) 30vw, 260px"
                    className="aspect-[3/1] w-full rounded-lg border border-border object-cover"
                  />
                  <span className="mt-2 block text-base font-bold uppercase tracking-wide text-muted-foreground">
                    {item.level}
                  </span>
                  <span className="mt-1 block text-base font-bold leading-6 text-foreground group-hover:text-primary dark:group-hover:text-brand-300">
                    {item.title}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {materials.length > 0 && (
            <ul className="mt-6 divide-y divide-border border-y border-border">
              {materials.map((material) => (
                <li key={material.id}>
                  <Link
                    href={`/materiais/${material.id}`}
                    onClick={() => track("homepage_cta_click", { action: "material", placement: "content-card" })}
                    className="group flex min-h-11 items-baseline gap-4 rounded-lg py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-bold text-foreground group-hover:text-primary dark:group-hover:text-brand-300">
                        {material.title}
                      </span>
                      {material.description && (
                        <span className="mt-1 line-clamp-2 block text-base leading-6 text-muted-foreground">
                          {material.description}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-base font-bold uppercase tracking-wide text-muted-foreground">
                      {material.level}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {articles.length > 0 && (
          <section aria-labelledby="homepage-articles-title">
            <div className="mb-4 flex items-end justify-between gap-4">
              <h3 id="homepage-articles-title" className="text-xl font-black text-[#0B1F3A] dark:text-[#F3F4F6]">
                Artigos recentes
              </h3>
              <Link
                href="/blog"
                onClick={() => track("homepage_cta_click", { action: "blog", placement: "content-highlights" })}
                className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-base font-bold text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:bg-primary/15"
              >
                Ver todos <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <ul className="divide-y divide-border border-y border-border">
              {articles.map((article) => (
                <li key={article.slug}>
                  <Link
                    href={`/blog/${article.slug}`}
                    onClick={() => track("homepage_cta_click", { action: "article", placement: "content-card" })}
                    className="group flex min-h-11 items-start gap-4 rounded-lg py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <FileText size={20} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-bold uppercase tracking-wide text-muted-foreground">
                        {article.category || "Artigo"} · {article.published}
                        {article.readingTime > 0 ? ` · ${article.readingTime} min de leitura` : ""}
                      </span>
                      <span className="mt-1 block text-base font-bold text-foreground group-hover:text-primary dark:group-hover:text-brand-300">
                        {article.title}
                      </span>
                      {article.excerpt && (
                        <span className="mt-1 line-clamp-2 block text-base leading-6 text-muted-foreground">
                          {article.excerpt}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </section>
  );
}

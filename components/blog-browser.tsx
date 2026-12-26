"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock3, Loader2, Search, X, ChevronDown } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { BlogCover } from "@/components/blog-cover";
import { BLOG_LEVELS, blogLevelMatches } from "@/lib/blog-level";

type BlogArticle = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  searchIndex?: string;
  readingTime: number;
  category: string | null;
  level?: string | null;
  published: Date | string | null;
};

function formatDate(value: Date | string | null): string {
  if (!value) return "Data não informada";
  return new Date(value).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function ArticleMeta({ article, light = false }: { article: BlogArticle; light?: boolean }) {
  return (
    <p
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-bold ${
        light ? "text-white/85" : "text-muted-foreground"
      }`}
    >
      <time dateTime={article.published ? new Date(article.published).toISOString() : undefined}>
        {formatDate(article.published)}
      </time>
      <span className="sr-only">, </span>
      <span aria-hidden="true" className="text-primary dark:text-brand-300">
        /
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Clock3 size={16} aria-hidden="true" className="text-primary dark:text-brand-300" />
        {article.readingTime} min de leitura
      </span>
      {article.level && (
        <span className="rounded-full border-2 border-current px-2.5 py-0.5">
          Nível {article.level.replace("-", "–")}
        </span>
      )}
    </p>
  );
}

export function BlogBrowser({ articles }: { articles: BlogArticle[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [level, setLevel] = useState("Todos");
  const [visibleCount, setVisibleCount] = useState(6);
  const [loadingMore, setLoadingMore] = useState(false);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const article of articles) {
      if (article.category) counts.set(article.category, (counts.get(article.category) ?? 0) + 1);
    }
    return counts;
  }, [articles]);
  const categories = useMemo(() => ["Todos", ...Array.from(categoryCounts.keys())], [categoryCounts]);

  const filteredArticles = useMemo(() => {
    const normalizedQuery = query
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR");
    return articles.filter((article) => {
      const searchable = `${article.title} ${article.excerpt} ${article.category || ""} ${article.searchIndex || ""}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("pt-BR");
      return (
        (!normalizedQuery || searchable.includes(normalizedQuery)) &&
        (category === "Todos" || article.category === category) &&
        blogLevelMatches(article.level, level)
      );
    });
  }, [articles, category, level, query]);

  const browsingAll = !query.trim() && category === "Todos" && level === "Todos";
  const featured = browsingAll ? filteredArticles[0] : undefined;
  const rest = featured ? filteredArticles.slice(1) : filteredArticles;
  const visibleArticles = rest.slice(0, visibleCount);
  const shownCount = (featured ? 1 : 0) + visibleArticles.length;
  const hasMore = visibleCount < rest.length;
  const progress = filteredArticles.length
    ? Math.round((shownCount / filteredArticles.length) * 100)
    : 100;

  function loadMore() {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    requestAnimationFrame(() => {
      setVisibleCount((current) => current + 6);
      setLoadingMore(false);
    });
  }

  function resetFilters() {
    setQuery("");
    setCategory("Todos");
    setLevel("Todos");
    setVisibleCount(6);
  }

  return (
    <section aria-labelledby="published-articles-title" className="space-y-10">
      {/* Índice do caderno: busca + categorias com contagem real. */}
      <div className="border-y-4 border-double border-[#0B1F3A] py-6 dark:border-white/70">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 id="published-articles-title" className="text-3xl font-black text-foreground sm:text-4xl">
              Índice do caderno
            </h2>
            <p className="mt-1 text-base font-bold text-muted-foreground" aria-live="polite">
              {filteredArticles.length}{" "}
              {filteredArticles.length === 1 ? "artigo publicado" : "artigos publicados"}
              {category !== "Todos" ? ` em ${category}` : ""}
              {query.trim() ? ` para “${query.trim()}”` : ""}
            </p>
          </div>
          <div className="relative w-full lg:max-w-md">
            <Search
              size={20}
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-primary dark:text-brand-300"
            />
            <label htmlFor="blog-search" className="sr-only">
              Buscar artigos
            </label>
            <input
              id="blog-search"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setVisibleCount(6);
              }}
              placeholder="Buscar por tema, verbo, dúvida…"
              className="min-h-14 w-full border-2 border-[#0B1F3A] bg-card py-3 pl-12 pr-12 text-base font-bold text-foreground shadow-[5px_5px_0_rgba(181,18,27,0.25)] outline-none transition placeholder:font-normal placeholder:text-muted-foreground focus:border-primary dark:border-white/60 dark:bg-card dark:shadow-[5px_5px_0_rgba(181,18,27,0.45)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center text-muted-foreground hover:bg-muted hover:text-primary"
              >
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2" aria-label="Filtrar artigos por categoria">
          {categories.map((item) => {
            const count = item === "Todos" ? articles.length : categoryCounts.get(item) ?? 0;
            const active = category === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setCategory(item);
                  setVisibleCount(6);
                }}
                aria-pressed={active}
                className={`inline-flex min-h-11 items-center gap-2 border-2 px-4 py-2 text-base font-black transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                  active
                    ? "border-[#0B1F3A] bg-[#0B1F3A] text-white shadow-[4px_4px_0_#B5121B] dark:border-white"
                    : "border-[#0B1F3A]/30 bg-white text-[#0B1F3A] hover:border-[#B5121B] hover:text-primary dark:border-white/35 dark:bg-card dark:text-white dark:hover:border-brand-300 dark:hover:text-brand-300"
                }`}
              >
                {item}
                <span
                  className={`inline-flex min-w-7 items-center justify-center px-1.5 py-0.5 text-base font-black ${
                    active ? "bg-[#B5121B] text-white" : "bg-[#FDECEC] text-[#8F0E15] dark:bg-brand-950 dark:text-brand-300"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <details className="filter-details mt-3">
          <summary>
            <span>Nível{level !== "Todos" ? `: ${level}` : ""}</span>
            <ChevronDown className="filter-chevron shrink-0 text-primary dark:text-brand-300" size={20} aria-hidden="true" />
          </summary>
        <div className="flex flex-wrap items-center gap-2 px-2 pb-3 pt-2" aria-label="Filtrar artigos por nível">
          {["Todos", ...BLOG_LEVELS].map((item) => {
            const count = articles.filter((a) => blogLevelMatches(a.level, item)).length;
            const active = level === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => { setLevel(item); setVisibleCount(6); }}
                aria-pressed={active}
                className={`inline-flex min-h-11 items-center gap-2 border-2 px-4 py-2 text-base font-black transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${active ? "border-[#B5121B] bg-[#B5121B] text-white" : "border-[#0B1F3A]/30 bg-white text-[#0B1F3A] hover:border-[#B5121B] dark:border-white/35 dark:bg-card dark:text-white"}`}
              >
                {item === "Todos" ? "Todos" : item}
                <span className="text-base font-black">({count})</span>
              </button>
            );
          })}
        </div>
        </details>
      </div>

      {filteredArticles.length === 0 ? (
        <EmptyState
          icon={<Search size={24} aria-hidden="true" />}
          title="Nada neste índice com esses filtros"
          description="Tente outra palavra — um verbo, um tema da aula — ou volte para todos os artigos."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="btn-primary inline-flex min-h-12 items-center justify-center text-base"
            >
              Limpar filtros
            </button>
          }
          className="p-10 text-center"
        />
      ) : (
        <>
          {featured && (
            <article className="group grid overflow-hidden border-2 border-[#0B1F3A] bg-white shadow-[8px_8px_0_rgba(181,18,27,0.22)] dark:border-white/50 dark:bg-card lg:grid-cols-2">
              <Link
                href={`/blog/${featured.slug}`}
                tabIndex={-1}
                aria-hidden="true"
                className="block focus:outline-none"
              >
                <BlogCover
                  slug={featured.slug}
                  title={featured.title}
                  category={featured.category}
                  size="featured"
                  className="h-full min-h-64 lg:aspect-auto lg:min-h-full"
                />
              </Link>
              <div className="flex flex-col justify-center gap-4 p-6 sm:p-9">
                <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">
                  Artigo em destaque
                </p>
                <h3 className="text-3xl font-black leading-tight text-foreground sm:text-4xl">
                  <Link
                    href={`/blog/${featured.slug}`}
                    className="decoration-[#B5121B] decoration-4 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    {featured.title}
                  </Link>
                </h3>
                {featured.excerpt && (
                  <p className="line-clamp-3 text-lg leading-8 text-muted-foreground">
                    {featured.excerpt}
                  </p>
                )}
                <ArticleMeta article={featured} />
                <Link
                  href={`/blog/${featured.slug}`}
                  className="btn-primary inline-flex min-h-12 w-fit items-center justify-center gap-2 px-6 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  Ler o artigo
                  <ArrowRight size={18} aria-hidden="true" className="transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </article>
          )}

          {visibleArticles.length > 0 && (
            <div className="grid gap-7 sm:grid-cols-2 xl:grid-cols-3">
              {visibleArticles.map((article, index) => (
                <article
                  key={article.id}
                  className="group flex flex-col overflow-hidden border-2 border-[#0B1F3A] bg-white shadow-[6px_6px_0_rgba(11,31,58,0.16)] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_rgba(181,18,27,0.28)] dark:border-white/40 dark:bg-card dark:shadow-[6px_6px_0_rgba(0,0,0,0.5)]"
                >
                  <Link href={`/blog/${article.slug}`} tabIndex={-1} aria-hidden="true" className="block focus:outline-none">
                    <BlogCover slug={article.slug} title={article.title} category={article.category} />
                  </Link>
                  <div className="flex flex-1 flex-col gap-3 p-5 sm:p-6">
                    <p className="flex items-center justify-between gap-3 text-base font-black uppercase tracking-[0.14em] text-primary dark:text-brand-300">
                      <span>{article.category || "Blog"}</span>
                      <span className="text-muted-foreground">
                        Nº {String(index + (featured ? 2 : 1)).padStart(2, "0")}
                      </span>
                    </p>
                    <h3 className="line-clamp-3 text-2xl font-black leading-tight text-foreground">
                      <Link
                        href={`/blog/${article.slug}`}
                        className="decoration-[#B5121B] decoration-[3px] underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                      >
                        {article.title}
                      </Link>
                    </h3>
                    {article.excerpt && (
                      <p className="line-clamp-3 text-base leading-7 text-muted-foreground">
                        {article.excerpt}
                      </p>
                    )}
                    <div className="mt-auto space-y-3 pt-2">
                      <ArticleMeta article={article} />
                      <Link
                        href={`/blog/${article.slug}`}
                        className="inline-flex min-h-11 items-center gap-2 text-base font-black text-primary underline decoration-2 underline-offset-4 hover:text-[#8F0E15] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:text-brand-300"
                      >
                        Abrir artigo
                        <ArrowUpRight size={18} aria-hidden="true" className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="border-t-2 border-[#0B1F3A]/20 pt-6 dark:border-white/25">
            <div
              className="h-2.5 w-full bg-[#0B1F3A]/10 dark:bg-white/15"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={filteredArticles.length}
              aria-valuenow={shownCount}
              aria-label="Artigos exibidos"
            >
              <div className="h-full bg-[#B5121B] transition-all" style={{ width: `${progress}%` }} />
            </div>
            <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
              <span className="text-base font-bold text-muted-foreground" aria-live="polite">
                Exibindo {shownCount} de {filteredArticles.length}{" "}
                {filteredArticles.length === 1 ? "artigo" : "artigos"}
              </span>
              {hasMore ? (
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="inline-flex min-h-12 min-w-52 items-center justify-center gap-2 border-2 border-[#0B1F3A] bg-white px-6 py-3 text-base font-black text-[#0B1F3A] shadow-[5px_5px_0_#B5121B] transition hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:border-white dark:bg-card dark:text-white"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Carregando...
                    </>
                  ) : (
                    "Carregar mais"
                  )}
                </button>
              ) : (
                <span className="text-base font-black uppercase tracking-[0.12em] text-primary dark:text-brand-300">
                  Fim do índice — por enquanto
                </span>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Loader2, Search, User, X } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

type BlogArticle = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  searchIndex?: string;
  readingTime: number;
  category: string | null;
  published: Date | string | null;
};

export function BlogBrowser({ articles }: { articles: BlogArticle[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [visibleCount, setVisibleCount] = useState(6);
  const [loadingMore, setLoadingMore] = useState(false);
  const categories = useMemo(() => ["Todos", ...Array.from(new Set(articles.map((article) => article.category).filter((value): value is string => Boolean(value))))], [articles]);
  const filteredArticles = useMemo(() => {
    const normalizedQuery = query.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
    return articles.filter((article) => {
      const searchable = `${article.title} ${article.excerpt} ${article.category || ""} ${article.searchIndex || ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
      return (!normalizedQuery || searchable.includes(normalizedQuery)) && (category === "Todos" || article.category === category);
    });
  }, [articles, category, query]);
  const visibleArticles = filteredArticles.slice(0, visibleCount);
  const hasMore = visibleCount < filteredArticles.length;

  function loadMore() {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    requestAnimationFrame(() => {
      setVisibleCount((current) => current + 6);
      setLoadingMore(false);
    });
  }

  return (
    <section aria-labelledby="published-articles-title" className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><h2 id="published-articles-title" className="text-2xl font-black text-foreground">Artigos publicados</h2><p className="text-base text-muted-foreground" aria-live="polite">{filteredArticles.length} {filteredArticles.length === 1 ? "artigo encontrado" : "artigos encontrados"}</p></div>
          <div className="relative w-full md:max-w-sm"><Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><label htmlFor="blog-search" className="sr-only">Buscar artigos</label><input id="blog-search" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(6); }} placeholder="Buscar artigos..." className="w-full rounded-lg border border-border bg-white py-3 pl-10 pr-10 text-base text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/30 dark:bg-card" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Limpar busca" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted-foreground hover:bg-muted"><X size={16} /></button>}</div>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Filtrar artigos por categoria">
          {categories.map((item) => <button key={item} type="button" onClick={() => { setCategory(item); setVisibleCount(6); }} aria-pressed={category === item} className={`inline-flex min-h-11 items-center rounded-lg border px-4 py-2 text-base font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${category === item ? "border-primary bg-primary text-white dark:bg-[#B5121B]" : "border-border bg-white text-muted-foreground hover:border-primary/25 hover:bg-primary/5 hover:text-primary dark:hover:text-brand-200 dark:bg-card dark:text-brand-300"}`}>{item}</button>)}
        </div>
      </div>

      {filteredArticles.length === 0 ? <EmptyState icon={<Search size={24} aria-hidden="true" />} title="Nenhum artigo corresponde aos filtros" description="Tente outra palavra-chave ou remova o filtro de categoria." action={<button type="button" onClick={() => { setQuery(""); setCategory("Todos"); setVisibleCount(6); }} className="btn-primary inline-flex min-h-12 items-center justify-center text-base">Limpar filtros</button>} className="p-10 text-center" /> : <><div className="divide-y divide-border border-y border-border">{visibleArticles.map((article) => <Link key={article.id} href={`/blog/${article.slug}`} className="group flex flex-col gap-4 py-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:flex-row sm:items-start sm:gap-6"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-3 text-base font-bold"><span className="rounded-lg bg-primary/10 px-3 py-1 text-primary dark:text-brand-300">{article.category || "Blog"}</span><span className="flex items-center gap-1.5 text-muted-foreground"><Calendar size={14} className="text-primary dark:text-brand-300" aria-hidden="true" /><time dateTime={article.published ? new Date(article.published).toISOString() : undefined}>{article.published ? new Date(article.published).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }) : "Data não informada"}</time></span></div><h3 className="mt-3 line-clamp-2 text-xl font-bold text-foreground group-hover:text-primary dark:group-hover:text-brand-300">{article.title}</h3>{article.excerpt && <p className="mt-2 line-clamp-2 text-base leading-6 text-muted-foreground">{article.excerpt}</p>}<div className="mt-3 flex flex-wrap items-center gap-3 text-base text-muted-foreground"><span className="flex items-center gap-2"><User size={16} className="text-primary dark:text-brand-300" aria-hidden="true" />Anderson Palafoz</span><span>{article.readingTime} min de leitura</span></div></div><span className="flex shrink-0 items-center gap-2 font-semibold text-primary dark:text-brand-300">Ler mais <ArrowRight size={18} aria-hidden="true" className="transition-transform group-hover:translate-x-1" /></span></Link>)}</div>{hasMore && <div className="flex flex-col items-center gap-2 pt-2"><button type="button" onClick={loadMore} disabled={loadingMore} className="inline-flex min-w-44 items-center justify-center gap-2 rounded-lg border border-primary px-5 py-3 text-base font-bold text-primary transition hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:text-brand-300">{loadingMore ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Carregando...</> : "Carregar mais"}</button><span className="text-base text-muted-foreground" aria-live="polite">Exibindo {visibleArticles.length} de {filteredArticles.length} artigos</span></div>}</>}
    </section>
  );
}

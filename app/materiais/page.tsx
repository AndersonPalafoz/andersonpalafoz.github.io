"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { Download, FileText, BookOpen, Zap, Headphones, PenTool, Search, Filter, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { GrammarGuidesSection } from "./guias-gramatica";
import { MaterialLoginLock } from "@/components/material-login-lock";

const CATEGORY_ICONS: Record<string, typeof FileText> = {
  Worksheets: FileText,
  Slides: PenTool,
  Áudios: Headphones,
  Exercícios: Zap,
  Artigos: BookOpen,
};

export default function MateriaisPage() {
  const [materiais, setMateriais] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ page: 1, pageSize: 24, total: 0, hasMore: false });
  const [facets, setFacets] = useState({ levels: [] as string[], categories: [] as string[] });
  const [completedMaterialIds, setCompletedMaterialIds] = useState<number[]>([]);
  const requestIdRef = useRef(0);
  const { status: sessionStatus } = useSession();

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const requestId = ++requestIdRef.current;
    const params = new URLSearchParams({ page: String(page), pageSize: "24" });
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (selectedLevel !== "all") params.set("level", selectedLevel);
    if (selectedCategory !== "all") params.set("category", selectedCategory);

    async function fetchMaterials() {
      page === 1 ? setLoading(true) : setLoadingMore(true);
      setError(null);
      try {
        const res = await fetch(`/api/materials?${params.toString()}`, { cache: sessionStatus === "authenticated" ? "no-store" : "force-cache", signal: controller.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Não foi possível carregar os materiais.");
        if (requestId !== requestIdRef.current) return;
        setMateriais((current) => page === 1 ? data.materials || [] : [...current, ...(data.materials || [])]);
        setMeta(data.meta || { page, pageSize: 24, total: 0, hasMore: false });
        setFacets({ levels: data.facets?.levels || [], categories: data.facets?.categories || [] });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        const message = err instanceof Error ? err.message : "Erro ao carregar materiais.";
        setError(message);
        if (page > 1) toast.error(message);
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    }

    void fetchMaterials();
    return () => controller.abort();
  }, [page, searchQuery, selectedLevel, selectedCategory, sessionStatus]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (sessionStatus !== "authenticated") {
        setCompletedMaterialIds([]);
        return;
      }

      fetch("/api/materials/progress", { cache: "no-store", signal: controller.signal })
        .then((response) => response.json())
        .then((data) => {
          if (!controller.signal.aborted) setCompletedMaterialIds(data.completedMaterialIds || []);
        })
        .catch((error) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
        });
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [sessionStatus]);

  const filteredMaterials = materiais;
  const niveis = facets.levels;
  const categorias = facets.categories;

  return (
    <div className="w-full">
      {/* Hero Section */}
      <section className="public-hero relative px-4 py-20 md:px-8 lg:px-16 border-b border-border dark:border-border">
        <div className="pointer-events-none absolute -right-32 top-10 h-80 w-80 rounded-full bg-primary/10 blur-3xl dark:bg-muted/60" />
        <div className="max-w-7xl mx-auto w-full">
          <div className="space-y-8 max-w-3xl">
            <div className="space-y-4">
              <span className="section-kicker">
                Biblioteca Acadêmica
              </span>
              <h1 className="text-4xl font-black leading-tight tracking-tight text-foreground dark:text-foreground sm:text-5xl md:text-6xl">
                Materiais
                <br />
                <span className="text-primary">para estudar melhor</span>
              </h1>
              <p className="text-lg text-muted-foreground dark:text-muted-foreground leading-relaxed">
                Explore worksheets, guias, recursos interativos e templates autorais para praticar inglês com autonomia — do nível A1 ao C2.
              </p>
            </div>

            {/* Barra de Busca e Filtros */}
            <div className="surface-card p-6 space-y-4">
              <div className="relative">
                <Search className="absolute left-4 top-3.5 text-muted-foreground" size={20} aria-hidden="true" />
                <label htmlFor="material-search" className="sr-only">Pesquisar materiais</label>
                <input
                  id="material-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Pesquisar material por título ou tema..."
                  className="w-full h-12 pl-12 pr-4 rounded-xl border border-border dark:border-border outline-none focus:border-primary text-sm transition bg-muted/50 dark:bg-muted dark:text-foreground"
                />
              </div>

              <div className="flex flex-wrap gap-4 items-center justify-between pt-2" aria-label="Filtros da biblioteca">
                <div className="flex flex-wrap items-center gap-2 pb-2 min-w-0">
                  <span className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1">
                    <Filter size={14} aria-hidden="true" /> Nível:
                  </span>
                  <button
                    onClick={() => { setSelectedLevel("all"); setPage(1); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      selectedLevel === "all" ? "bg-primary text-white" : "bg-muted dark:bg-muted text-foreground dark:text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Todos
                  </button>
                  {niveis.map((niv) => (
                    <button
                      key={niv}
                      onClick={() => { setSelectedLevel(niv); setPage(1); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        selectedLevel === niv ? "bg-primary text-white" : "bg-muted dark:bg-muted text-foreground dark:text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {niv}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pb-2 min-w-0">
                  <span className="text-xs font-bold uppercase text-muted-foreground">Categoria:</span>
                  <button
                    onClick={() => { setSelectedCategory("all"); setPage(1); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      selectedCategory === "all" ? "bg-stone-800 dark:bg-muted text-white" : "bg-muted dark:bg-muted text-foreground dark:text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Todas
                  </button>
                  {categorias.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => { setSelectedCategory(cat); setPage(1); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        selectedCategory === cat ? "bg-stone-800 dark:bg-muted text-white" : "bg-muted dark:bg-muted text-foreground dark:text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lista de Materiais */}
      <section className="py-16 px-4 md:px-8 lg:px-16 bg-muted/60 dark:bg-background">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-between items-center mb-8">
            <h2 aria-live="polite" className="text-3xl font-bold text-foreground dark:text-foreground">
              {meta.total} materiais disponíveis
            </h2>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8" aria-busy="true" aria-label="Carregando materiais...">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="flex flex-col justify-between rounded-2xl border border-border/80 dark:border-border bg-white dark:bg-card p-8 shadow-sm animate-pulse">
                  <div>
                    <div className="flex items-start justify-between mb-4 gap-3">
                      <div className="w-12 h-12 bg-muted dark:bg-muted rounded-xl" />
                      <div className="w-16 h-6 bg-muted dark:bg-muted rounded-full" />
                    </div>
                    <div className="w-24 h-4 bg-muted dark:bg-muted rounded mb-3" />
                    <div className="w-3/4 h-6 bg-muted dark:bg-muted rounded mb-3" />
                    <div className="space-y-2 mb-6">
                      <div className="w-full h-4 bg-muted dark:bg-muted rounded" />
                      <div className="w-5/6 h-4 bg-muted dark:bg-muted rounded" />
                    </div>
                  </div>
                  <div className="w-full h-12 bg-muted dark:bg-muted rounded-xl" />
                </div>
              ))}
            </div>
          ) : error && filteredMaterials.length === 0 ? (
            <div role="alert" className="text-center py-20 bg-white dark:bg-card rounded-2xl border border-primary/25 dark:border-primary/30">
              <AlertCircle size={48} aria-hidden="true" className="mx-auto text-primary mb-3" />
              <p className="text-foreground dark:text-foreground font-bold text-lg">Não foi possível carregar a biblioteca.</p>
              <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground">{error}</p>
              <button type="button" onClick={() => setPage(1)} className="mt-4 text-xs font-bold uppercase text-primary hover:underline">Tentar novamente</button>
            </div>
          ) : filteredMaterials.length === 0 ? (
            <div className="text-center py-20 bg-white dark:bg-card rounded-2xl border border-border dark:border-border">
              <FileText size={48} aria-hidden="true" className="mx-auto text-muted-foreground dark:text-muted-foreground mb-3" />
              <p className="text-muted-foreground dark:text-muted-foreground font-medium text-lg">Nenhum material encontrado para esta busca.</p>
              <button
                onClick={() => { setSearchInput(""); setSearchQuery(""); setSelectedLevel("all"); setSelectedCategory("all"); setPage(1); }}
                className="mt-4 text-xs font-bold uppercase text-primary hover:underline"
              >
                Limpar filtros de pesquisa
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredMaterials.map((material) => {
                const Icon = CATEGORY_ICONS[material.category] || FileText;
                return (
                  <div
                    key={material.id}
                    className="group interactive-card flex flex-col justify-between rounded-3xl border border-border/80 bg-white p-6 shadow-sm dark:border-border dark:bg-card sm:p-7"
                  >
                    <div>
                      <div className="flex items-start justify-between mb-4 gap-3">
                        <div className="w-12 h-12 bg-primary/5 dark:bg-red-950 text-primary dark:text-red-400 rounded-xl flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors duration-300">
                          <Icon size={24} aria-hidden="true" />
                        </div>
                        <div className="flex flex-wrap justify-end gap-2">
                          {completedMaterialIds.includes(Number(material.id)) && <span className="inline-flex items-center gap-1 rounded-full bg-success-50 dark:bg-success-950/60 px-3 py-1 text-xs font-bold text-success-700 dark:text-success-300"><CheckCircle2 size={13} aria-hidden="true" /> Concluído</span>}
                          <span className="bg-primary/10 dark:bg-red-950 text-primary dark:text-red-400 px-3 py-1 rounded-full text-xs font-bold">
                            {material.level}
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{material.category}</span>
                      <h3 className="text-xl font-bold text-foreground dark:text-foreground mt-1 mb-2 group-hover:text-primary transition-colors">
                        {material.title}
                      </h3>
                      <p className="text-muted-foreground dark:text-muted-foreground text-sm leading-relaxed mb-6 line-clamp-3">
                        {material.description || "Recurso didático autoral desenvolvido para prática em sala e estudo autônomo."}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2">
                      {sessionStatus === "unauthenticated" && <MaterialLoginLock materialId={Number(material.id)} />}
                      <Link href={`/materiais/${material.id}`} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-primary/90 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                        <Download size={18} aria-hidden="true" />
                        <span>Visualizar material</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
              {loadingMore && (
                <>
                  {[1, 2, 3].map((i) => (
                    <div key={`skeleton-more-${i}`} className="flex flex-col justify-between rounded-2xl border border-border/80 dark:border-border bg-white dark:bg-card p-8 shadow-sm animate-pulse opacity-70">
                      <div>
                        <div className="flex items-start justify-between mb-4 gap-3">
                          <div className="w-12 h-12 bg-muted dark:bg-muted rounded-xl" />
                          <div className="w-16 h-6 bg-muted dark:bg-muted rounded-full" />
                        </div>
                        <div className="w-24 h-4 bg-muted dark:bg-muted rounded mb-3" />
                        <div className="w-3/4 h-6 bg-muted dark:bg-muted rounded mb-3" />
                        <div className="space-y-2 mb-6">
                          <div className="w-full h-4 bg-muted dark:bg-muted rounded" />
                          <div className="w-5/6 h-4 bg-muted dark:bg-muted rounded" />
                        </div>
                      </div>
                      <div className="w-full h-12 bg-muted dark:bg-muted rounded-xl" />
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {!loading && filteredMaterials.length > 0 && (
            <div className="mt-10 flex flex-col items-center gap-3" aria-live="polite">
              {meta.hasMore ? (
                <button type="button" onClick={() => setPage((current) => current + 1)} disabled={loadingMore} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary px-5 py-3 text-sm font-bold text-primary transition hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-primary/15">
                  {loadingMore && <Loader2 size={17} className="animate-spin" />}
                  {loadingMore ? "Carregando materiais…" : "Carregar mais materiais"}
                </button>
              ) : (
                <p className="text-sm text-muted-foreground dark:text-muted-foreground">Todos os {meta.total} materiais disponíveis foram carregados.</p>
              )}
              <p className="text-xs text-muted-foreground dark:text-muted-foreground">Exibindo {filteredMaterials.length} de {meta.total} materiais</p>
            </div>
          )}
        </div>
      </section>

      {/* Seção de Guias de Gramática em PDF */}
      <GrammarGuidesSection />
    </div>
  );
}

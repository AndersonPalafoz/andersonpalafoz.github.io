"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { Eye, FileText, BookOpen, Zap, Headphones, PenTool, Search, Filter, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { MaterialLoginLock } from "@/components/material-login-lock";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { MateriaisVitrine } from "@/components/materiais-vitrine";
import { categoriasMateriaisVitrine, filtrarMateriaisVitrine, mesclarCatalogoComBanco, niveisMateriaisVitrine, type LinhaBancoVitrine } from "@/lib/materiais-vitrine-catalogo";
import { LearningImagePilot } from "@/components/learning-image-pilot";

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
  const [meta, setMeta] = useState({ page: 1, pageSize: 12, total: 0, hasMore: false });
  const [facets, setFacets] = useState({ levels: [] as string[], categories: [] as string[] });
  // Linhas da vitrine vindas do banco (campo `vitrine` da API). Antes da
  // primeira resposta — ou se a API falhar — a vitrine usa o catálogo do
  // site como fallback: os itens públicos nunca somem por falta de seed.
  const [vitrineBanco, setVitrineBanco] = useState<LinhaBancoVitrine[]>([]);
  const [completedMaterialIds, setCompletedMaterialIds] = useState<number[]>([]);
  const [retryCount, setRetryCount] = useState(0);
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
    const params = new URLSearchParams({ page: String(page), pageSize: "12" });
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
        setMeta(data.meta || { page, pageSize: 12, total: 0, hasMore: false });
        setFacets({ levels: data.facets?.levels || [], categories: data.facets?.categories || [] });
        if (Array.isArray(data.vitrine)) setVitrineBanco(data.vitrine);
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
  }, [page, searchQuery, selectedLevel, selectedCategory, sessionStatus, retryCount]);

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
  // Fonte única: a vitrine lê as linhas do banco (mesma tabela da
  // biblioteca, que a API já exclui da lista para não duplicar) e cai
  // para o catálogo do site enquanto o seed não importa os itens.
  const vitrineItems = mesclarCatalogoComBanco(vitrineBanco);
  // Níveis/categorias da vitrine entram nos botões mesmo com a biblioteca
  // do banco vazia; os da biblioteca somam.
  const niveis = Array.from(new Set([...niveisMateriaisVitrine(vitrineItems), ...facets.levels])).sort();
  const categorias = Array.from(new Set([...categoriasMateriaisVitrine(vitrineItems), ...facets.categories]));
  // A vitrine participa da busca e dos filtros (B2) no cliente, junto com
  // a biblioteca, em vez de sumir com filtro ativo.
  const filtroAtivo = searchQuery.trim() !== "" || selectedLevel !== "all" || selectedCategory !== "all";
  const vitrineFiltrada = filtrarMateriaisVitrine({ search: searchQuery, level: selectedLevel, category: selectedCategory }, vitrineItems);
  const totalVitrineExibida = vitrineFiltrada.length;
  const totalDisponivel = meta.total + totalVitrineExibida;

  return (
    <div className="w-full">
      {/* Hero Section */}
      <section className="public-hero relative px-4 py-20 md:px-8 lg:px-16 border-b border-border dark:border-border">
        <div className="max-w-7xl mx-auto w-full">
          <div className="space-y-8 max-w-3xl">
            <PageHeader
              kicker="Meus materiais"
              title={
                <>
                  Materiais
                  <br />
                  <span className="text-primary dark:text-brand-300">para estudar inglês</span>
                </>
              }
              lede="Guias e worksheets que eu mesmo escrevo para você praticar entre uma aula e outra. Os gratuitos você baixa inteiros, sem cadastro; os pagos mostram o preço no cartão. Não sabe seu nível? Faça o teste gratuito antes de escolher. Aulas do A1 ao B2; materiais podem avançar até C1 e C2."
            />

            <p className="text-base leading-7 text-muted-foreground">
              Quer praticar gramática agora, sem baixar nada?{" "}
              <Link href="/praticar/gramatica" className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4 dark:text-brand-300">
                Treino rápido de gramática com correção na hora →
              </Link>
            </p>

            {/* Barra de Busca e Filtros */}
            <div className="surface-card p-6 space-y-4">
              <div className="relative">
                <Search className="absolute left-4 top-3.5 text-muted-foreground" size={20} aria-hidden="true" />
                <label htmlFor="material-search" className="sr-only">Pesquisar materiais</label>
                <input
                  id="material-search"
                  type="search"
                  value={searchInput}
                  aria-describedby="material-search-hint"
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Escape" && searchInput) { e.preventDefault(); setSearchInput(""); } }}
                  placeholder="Pesquisar material por título ou tema..."
                  className="w-full h-12 pl-12 pr-4 rounded-lg border border-border dark:border-border focus:border-primary focus:ring-2 focus:ring-primary/30 text-base transition bg-muted/50 dark:bg-muted dark:text-foreground"
                />
                <p id="material-search-hint" className="mt-2 text-base text-muted-foreground">Busca por título ou tema, incluindo os materiais em destaque; Esc limpa a busca.</p>
              </div>

              <div className="flex flex-wrap gap-4 items-center justify-between pt-2">
                <fieldset className="flex flex-wrap items-center gap-2 pb-2 min-w-0">
                  <legend className="sr-only">Filtrar por nível</legend>
                  <span aria-hidden="true" className="text-base font-bold uppercase text-muted-foreground flex items-center gap-1">
                    <Filter size={14} aria-hidden="true" /> Nível:
                  </span>
                  <button
                    type="button"
                    aria-pressed={selectedLevel === "all"}
                    onClick={() => { setSelectedLevel("all"); setPage(1); }}
                    className={`min-h-11 px-3 py-1.5 rounded-lg text-base font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                      selectedLevel === "all" ? "bg-primary text-white dark:bg-[#B5121B]" : "bg-muted dark:bg-muted text-foreground dark:text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Todos
                  </button>
                  {niveis.map((niv) => (
                    <button
                      type="button"
                      aria-pressed={selectedLevel === niv}
                      key={niv}
                      onClick={() => { setSelectedLevel(niv); setPage(1); }}
                      className={`min-h-11 px-3 py-1.5 rounded-lg text-base font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                        selectedLevel === niv ? "bg-primary text-white dark:bg-[#B5121B]" : "bg-muted dark:bg-muted text-foreground dark:text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {niv}
                    </button>
                  ))}
                </fieldset>

                <fieldset className="flex flex-wrap items-center gap-2 pb-2 min-w-0">
                  <legend className="sr-only">Filtrar por categoria</legend>
                  <span aria-hidden="true" className="text-base font-bold uppercase text-muted-foreground">Categoria:</span>
                  <button
                    type="button"
                    aria-pressed={selectedCategory === "all"}
                    onClick={() => { setSelectedCategory("all"); setPage(1); }}
                    className={`min-h-11 px-3 py-1.5 rounded-lg text-base font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                      selectedCategory === "all" ? "bg-primary text-white dark:bg-[#B5121B]" : "bg-muted dark:bg-muted text-foreground dark:text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Todas
                  </button>
                  {categorias.map((cat) => (
                    <button
                      type="button"
                      aria-pressed={selectedCategory === cat}
                      key={cat}
                      onClick={() => { setSelectedCategory(cat); setPage(1); }}
                      className={`min-h-11 px-3 py-1.5 rounded-lg text-base font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                        selectedCategory === cat ? "bg-primary text-white dark:bg-[#B5121B]" : "bg-muted dark:bg-muted text-foreground dark:text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </fieldset>
              </div>
              {filtroAtivo && (
                <button type="button" onClick={() => { setSearchInput(""); setSearchQuery(""); setSelectedLevel("all"); setSelectedCategory("all"); setPage(1); }} className="inline-flex min-h-11 items-center justify-center rounded-lg border-2 border-[#0B1F3A] px-4 py-2 text-base font-bold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Limpar busca e filtros</button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Vitrine filtrada pela mesma busca/nível da biblioteca (B2). */}
      {vitrineFiltrada.length > 0 && <MateriaisVitrine items={vitrineFiltrada} />}
      {!filtroAtivo && <LearningImagePilot surfaces={["th", "sobrevivencia"]} />}

      <section className="py-16 px-4 md:px-8 lg:px-16 bg-muted/60 dark:bg-background">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-between items-center mb-8">
            <h2 aria-live="polite" className="text-3xl font-bold text-[#0B1F3A] dark:text-foreground">
              {filtroAtivo
                ? `${totalDisponivel} ${totalDisponivel === 1 ? "material encontrado" : "materiais encontrados"}`
                : `${totalDisponivel} materiais disponíveis`}
            </h2>
          </div>

          {loading ? (
            <div className="divide-y divide-border border-y border-border" aria-busy="true" role="status" aria-label="Carregando materiais...">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="flex flex-col gap-4 py-6 sm:flex-row sm:items-start">
                  <div className="h-12 w-12 shrink-0 animate-pulse rounded-lg bg-muted dark:bg-muted" />
                  <div className="min-w-0 flex-1 animate-pulse">
                    <div className="h-4 w-24 rounded bg-muted dark:bg-muted" />
                    <div className="mt-3 h-6 w-3/4 rounded bg-muted dark:bg-muted" />
                    <div className="mt-2 h-4 w-full rounded bg-muted dark:bg-muted" />
                    <div className="mt-2 h-4 w-5/6 rounded bg-muted dark:bg-muted" />
                  </div>
                  <div className="h-12 w-full shrink-0 animate-pulse rounded-lg bg-muted dark:bg-muted sm:w-48" />
                </div>
              ))}
            </div>
          ) : error && filteredMaterials.length === 0 ? (
            <div role="alert">
              <EmptyState
                icon={<AlertCircle size={24} aria-hidden="true" />}
                title="Não foi possível carregar a biblioteca."
                description={error}
                action={
                  <button type="button" onClick={() => { setPage(1); setRetryCount((count) => count + 1); }} className="btn-primary inline-flex min-h-12 items-center justify-center">Tentar novamente</button>
                }
                className="px-6 py-16 text-center"
              />
            </div>
          ) : filteredMaterials.length === 0 && vitrineFiltrada.length > 0 ? (
            <p className="border-y border-border py-6 text-base text-muted-foreground dark:text-muted-foreground">
              {filtroAtivo
                ? "Os materiais em destaque acima correspondem à sua busca."
                : "Os materiais em destaque acima estão disponíveis para baixar ou pedir pelo WhatsApp."}
            </p>
          ) : filteredMaterials.length === 0 ? (
            <EmptyState
              icon={<FileText size={24} aria-hidden="true" />}
              title="Nenhum material encontrado para esta busca."
              description="Tente outra palavra-chave ou ajuste os filtros de nível e categoria."
              action={
                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => { setSearchInput(""); setSearchQuery(""); setSelectedLevel("all"); setSelectedCategory("all"); setPage(1); }}
                    className="btn-primary inline-flex min-h-12 items-center justify-center"
                  >
                    Limpar filtros de pesquisa
                  </button>
                  <Link href="/teste-de-nivel" className="btn-secondary inline-flex min-h-12 items-center justify-center">
                    Fazer o teste de nível
                  </Link>
                </div>
              }
              className="px-6 py-16 text-center"
            />
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {filteredMaterials.map((material) => {
                const Icon = CATEGORY_ICONS[material.category] || FileText;
                return (
                  <article
                    key={material.id}
                    className="group flex flex-col gap-4 py-6 sm:flex-row sm:items-start"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-white dark:bg-brand-950 dark:text-brand-300">
                      <Icon size={24} aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold uppercase tracking-wider text-muted-foreground">{material.category}</span>
                        <span className="rounded-lg bg-primary/10 px-3 py-1 text-base font-bold text-primary dark:bg-brand-950 dark:text-brand-300">
                          {material.level}
                        </span>
                        {completedMaterialIds.includes(Number(material.id)) && <span className="inline-flex items-center gap-1 rounded-lg bg-success-50 px-3 py-1 text-base font-bold text-success-700 dark:bg-success-950/60 dark:text-success-300"><CheckCircle2 size={13} aria-hidden="true" /> Concluído</span>}
                      </div>
                      <h3 className="mt-2 break-words text-xl font-bold text-foreground transition-colors group-hover:text-primary dark:text-foreground dark:group-hover:text-brand-300">
                        {material.title}
                      </h3>
                      {material.description && (
                        <p className="mt-1 line-clamp-3 break-words text-base leading-relaxed text-muted-foreground dark:text-muted-foreground">
                          {material.description}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col gap-2 sm:w-48">
                      {sessionStatus === "unauthenticated" && <MaterialLoginLock materialId={Number(material.id)} />}
                      <Link href={`/materiais/${material.id}`} aria-label={`Visualizar material: ${material.title}`} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-4 py-3 text-base font-semibold text-white shadow-[3px_3px_0_rgba(11,31,58,0.22)] transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                        <Eye size={18} aria-hidden="true" />
                        <span>Visualizar material</span>
                      </Link>
                    </div>
                  </article>
                );
              })}
              {loadingMore && (
                <>
                  {[1, 2, 3].map((i) => (
                    <div key={`skeleton-more-${i}`} className="flex flex-col gap-4 py-6 opacity-70 sm:flex-row sm:items-start">
                      <div className="h-12 w-12 shrink-0 animate-pulse rounded-lg bg-muted dark:bg-muted" />
                      <div className="min-w-0 flex-1 animate-pulse">
                        <div className="h-4 w-24 rounded bg-muted dark:bg-muted" />
                        <div className="mt-3 h-6 w-3/4 rounded bg-muted dark:bg-muted" />
                        <div className="mt-2 h-4 w-full rounded bg-muted dark:bg-muted" />
                        <div className="mt-2 h-4 w-5/6 rounded bg-muted dark:bg-muted" />
                      </div>
                      <div className="h-12 w-full shrink-0 animate-pulse rounded-lg bg-muted dark:bg-muted sm:w-48" />
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {!loading && filteredMaterials.length > 0 && (
            <div className="mt-10 flex flex-col items-center gap-3" aria-live="polite">
              {meta.hasMore ? (
                <button type="button" onClick={() => setPage((current) => current + 1)} disabled={loadingMore} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-primary px-5 py-3 text-base font-bold text-primary transition hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-primary/15 dark:text-brand-300">
                  {loadingMore && <Loader2 size={17} className="animate-spin" />}
                  {loadingMore ? "Carregando materiais…" : "Carregar mais materiais"}
                </button>
              ) : (
                <p className="text-base text-muted-foreground dark:text-muted-foreground">Todos os {totalDisponivel} materiais disponíveis foram carregados.</p>
              )}
              <p className="text-base text-muted-foreground dark:text-muted-foreground">Exibindo {filteredMaterials.length + totalVitrineExibida} de {totalDisponivel} materiais</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

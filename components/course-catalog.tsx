"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpDown, Filter, Layers, Search } from "lucide-react";
import { WishlistToggle } from "@/components/course-engagement";
import { getSyncModalityLabel } from "@/lib/course-types";
import {
  COURSE_PURPOSE_DEFINITIONS,
  deriveDisplayModality,
  DISPLAY_MODALITY_LABELS,
  getEspAreaLabel,
  isCoursePurpose,
} from "@/lib/course-purposes";
import { CalendarDays, GraduationCap } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { isCourseFree } from "@/lib/course-pricing";


// next/image (srcset p/ o A14 — B18) só para URL local ou host da allowlist
// do next.config; URL livre de outro host segue <img> lazy, sem quebrar.
const OPTIMIZABLE_HOSTS = new Set([
  "hebbkx1anhila5yf.public.blob.vercel-storage.com",
  "img.youtube.com",
  "lh3.googleusercontent.com",
]);
function isOptimizableImage(url: string) {
  if (url.startsWith("/")) return true;
  try { return OPTIMIZABLE_HOSTS.has(new URL(url).hostname); } catch { return false; }
}

type CatalogCourse = {
  id: number;
  level: string;
  title: string;
  description: string | null;
  modules: number | null;
  imageUrl: string | null;
  isFree: boolean;
  price: string | number | null;
  category: string | null;
  courseType?: number | null;
  hasExternalEnvironment?: boolean;
  syncModality?: string | null;
  purpose?: string | null;
  espArea?: string | null;
  publishedOffers?: Array<{
    id: number;
    offerName: string;
    academicTerm: string;
    institution?: string | null;
    modality?: string | null;
    classDays?: string | null;
    classTime?: string | null;
  }>;
};

export function CourseCatalog({
  courses,
  purchasedCourseIds,
  enrolledCourseIds,
  wishlistCourseIds,
}: {
  courses: CatalogCourse[];
  purchasedCourseIds: number[];
  enrolledCourseIds: number[];
  wishlistCourseIds: number[];
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedPrice, setSelectedPrice] = useState("all");
  const [selectedPurpose, setSelectedPurpose] = useState("all");
  const [selectedModality, setSelectedModality] = useState("all");
  const [sortOrder, setSortOrder] = useState("recommended");

  const levels = useMemo(() => Array.from(new Set(courses.map((course) => course.level))).sort(), [courses]);
  const categories = useMemo(
    () => Array.from(new Set(courses.map((course) => course.category).filter(Boolean) as string[])).sort(),
    [courses],
  );
  const purchased = useMemo(() => new Set(purchasedCourseIds), [purchasedCourseIds]);
  const enrolled = useMemo(() => new Set(enrolledCourseIds), [enrolledCourseIds]);
  const wishlist = useMemo(() => new Set(wishlistCourseIds), [wishlistCourseIds]);
  const filteredCourses = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    return courses.filter((course) => {
      const matchesQuery = !query || [course.title, course.description, course.category, course.level]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase().includes(query));
      const matchesLevel = selectedLevel === "all" || course.level === selectedLevel;
      const matchesCategory = selectedCategory === "all" || course.category === selectedCategory;
      const matchesPrice = selectedPrice === "all" || (selectedPrice === "free" ? isCourseFree(course) : !isCourseFree(course));
      // Finalidade só filtra curso classificado; modalidade é derivada
      // (EAD pleno/assistido/semipresencial/presencial com online).
      const matchesPurpose = selectedPurpose === "all" || course.purpose === selectedPurpose;
      const matchesModality =
        selectedModality === "all" || deriveDisplayModality(course) === selectedModality;
      return matchesQuery && matchesLevel && matchesCategory && matchesPrice && matchesPurpose && matchesModality;
    }).sort((a, b) => {
      if (sortOrder === "title") return a.title.localeCompare(b.title, "pt-BR");
      if (sortOrder === "price-asc") return Number(a.price || 0) - Number(b.price || 0);
      if (sortOrder === "price-desc") return Number(b.price || 0) - Number(a.price || 0);
      return 0;
    });
  }, [courses, searchQuery, selectedLevel, selectedCategory, selectedPrice, selectedPurpose, selectedModality, sortOrder]);

  return (
    <>
      <div className="surface-card mb-6 p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-3.5 text-muted-foreground" size={19} />
          <label htmlFor="course-search" className="sr-only">Pesquisar cursos</label>
          <input
            id="course-search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Pesquisar curso, nível ou categoria"
            className="field-control h-12 pl-11 pr-4"
          />
        </div>
        <details className="mt-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-black text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><Filter size={17} aria-hidden="true" /> Filtrar cursos</summary>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1 text-base font-black uppercase tracking-wide text-muted-foreground"><Filter size={14} aria-hidden="true" /> Nível</span>
          {["all", ...levels].map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setSelectedLevel(level)}
              aria-pressed={selectedLevel === level}
              className={`inline-flex min-h-11 items-center rounded-lg px-3 py-1.5 text-base font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${selectedLevel === level ? "bg-primary text-white dark:bg-[#B5121B]" : "border border-border bg-card text-muted-foreground hover:border-primary/25 hover:bg-primary/5 hover:text-primary dark:hover:text-brand-200 dark:text-brand-300"}`}
            >
              {level === "all" ? "Todos" : level}
            </button>
          ))}
          {categories.length > 0 && (
            <>
              <span className="ml-2 mr-1 text-base font-black uppercase tracking-wide text-muted-foreground">Categoria</span>
              <select
                value={selectedCategory}
                onChange={(event) => setSelectedCategory(event.target.value)}
                aria-label="Filtrar cursos por categoria"
                className="min-h-11 rounded-lg border border-border bg-card px-3 py-1.5 text-base font-bold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
              >
                <option value="all">Todas</option>
                {categories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </>
          )}
          <span className="ml-2 mr-1 text-base font-black uppercase tracking-wide text-muted-foreground">Investimento</span>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por preço">
            {[{ id: "all", label: "Todos" }, { id: "free", label: "Gratuitos" }, { id: "paid", label: "Pagos" }].map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={selectedPrice === option.id}
                onClick={() => setSelectedPrice(option.id)}
                className={`inline-flex min-h-11 items-center rounded-lg px-3 py-1.5 text-base font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${selectedPrice === option.id ? "bg-primary text-white dark:bg-[#B5121B]" : "border border-border bg-card text-muted-foreground hover:border-primary/25 hover:bg-primary/5 hover:text-primary dark:hover:text-brand-200 dark:text-brand-300"}`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <span className="ml-2 mr-1 text-base font-black uppercase tracking-wide text-muted-foreground">Finalidade</span>
          <select
            value={selectedPurpose}
            onChange={(event) => setSelectedPurpose(event.target.value)}
            aria-label="Filtrar cursos por finalidade"
            className="min-h-11 rounded-lg border border-border bg-card px-3 py-1.5 text-base font-bold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
          >
            <option value="all">Todas</option>
            <option value="tradicional">Inglês Tradicional</option>
            <option value="fins_especificos">Fins Específicos</option>
          </select>
          <span className="ml-2 mr-1 text-base font-black uppercase tracking-wide text-muted-foreground">Modalidade</span>
          <select
            value={selectedModality}
            onChange={(event) => setSelectedModality(event.target.value)}
            aria-label="Filtrar cursos por modalidade"
            className="min-h-11 rounded-lg border border-border bg-card px-3 py-1.5 text-base font-bold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
          >
            <option value="all">Todas</option>
            <option value="ead_pleno">EAD pleno</option>
            <option value="ead_assistido">EAD assistido</option>
            <option value="semipresencial">Semipresencial</option>
            <option value="presencial_com_online">Presencial com conteúdo online</option>
          </select>
        </div>
        </details>
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h3 aria-live="polite" className="text-xl font-black text-foreground">
            {filteredCourses.length === courses.length ? `${courses.length} cursos` : `${filteredCourses.length} de ${courses.length} cursos`}
          </h3>
          <label className="flex items-center gap-2 text-base font-bold text-muted-foreground">
            <ArrowUpDown size={15} aria-hidden="true" />
            <span>Ordenar</span>
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
              aria-label="Ordenar cursos"
              className="min-h-11 rounded-lg border border-border bg-card px-3 py-2 text-base font-bold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
            >
              <option value="recommended">Recomendados</option>
              <option value="title">Ordem alfabética</option>
              <option value="price-asc">Menor preço</option>
              <option value="price-desc">Maior preço</option>
            </select>
          </label>
        </div>
        {(searchQuery || selectedLevel !== "all" || selectedCategory !== "all" || selectedPrice !== "all" || selectedPurpose !== "all" || selectedModality !== "all" || sortOrder !== "recommended") && (
          <button type="button" onClick={() => { setSearchQuery(""); setSelectedLevel("all"); setSelectedCategory("all"); setSelectedPrice("all"); setSelectedPurpose("all"); setSelectedModality("all"); setSortOrder("recommended"); }} className="self-start text-base font-black uppercase tracking-wide text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:self-auto dark:text-brand-300">Limpar filtros</button>
        )}
      </div>

      {filteredCourses.length === 0 ? (
        <EmptyState
          icon={<Search size={24} aria-hidden="true" />}
          title="Nenhum curso corresponde aos filtros atuais."
          description="Tente outro termo ou remova algum filtro."
          action={
            <button type="button" onClick={() => { setSearchQuery(""); setSelectedLevel("all"); setSelectedCategory("all"); setSelectedPrice("all"); setSelectedPurpose("all"); setSelectedModality("all"); setSortOrder("recommended"); }} className="btn-primary inline-flex min-h-12 items-center justify-center text-base">Ver todos os cursos</button>
          }
          className="px-6 py-16 text-center"
        />
      ) : (
        <div className="space-y-4">
          {filteredCourses.map((course) => {
            const hasAccess = enrolled.has(course.id);
            const syncLabel = getSyncModalityLabel(course.syncModality);
            const wasPurchased = purchased.has(course.id);
            return (
              <article key={course.id} className="surface-card interactive-card group flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:p-6">
                {course.imageUrl ? (
                  isOptimizableImage(course.imageUrl) ? (
                    <Image src={course.imageUrl} alt={`Capa do curso ${course.title}`} loading="lazy" width={352} height={224} sizes="(max-width: 639px) 100vw, 176px" className="h-24 w-full shrink-0 rounded-lg object-cover sm:h-28 sm:w-44" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element -- capa com URL livre fora da allowlist do next/image
                    <img src={course.imageUrl} alt={`Capa do curso ${course.title}`} loading="lazy" decoding="async" width={352} height={224} className="h-24 w-full shrink-0 rounded-lg object-cover sm:h-28 sm:w-44" />
                  )
                ) : (
                  <div className="flex h-24 w-full shrink-0 items-center justify-center rounded-lg bg-primary text-3xl font-black text-white sm:h-28 sm:w-44 dark:bg-[#B5121B]" aria-hidden="true">
                    {course.level}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-lg bg-primary/10 px-2.5 py-1 text-base font-black uppercase tracking-wide text-primary dark:text-brand-300">{course.level}</span>
                    <span className="rounded-lg bg-muted px-3 py-1 text-base font-black">{isCourseFree(course) ? "Gratuito" : "Pago"}</span>
                    {isCoursePurpose(course.purpose) && (
                      <span className="rounded-lg bg-primary/10 px-3 py-1 text-base font-black text-primary dark:text-brand-300">
                        {COURSE_PURPOSE_DEFINITIONS[course.purpose].shortLabel}
                        {getEspAreaLabel(course.espArea) ? ` · ${getEspAreaLabel(course.espArea)}` : ""}
                      </span>
                    )}
                    <span className="rounded-lg border border-border px-3 py-1 text-base font-black">
                      {DISPLAY_MODALITY_LABELS[deriveDisplayModality(course)]}
                    </span>
                    <span className="ml-auto"><WishlistToggle courseId={course.id} initialSaved={wishlist.has(course.id)} /></span>
                  </div>
                  <h4 className="mt-3 text-2xl font-black text-foreground group-hover:text-primary dark:group-hover:text-brand-300">{course.title}</h4>
                  {course.category && <p className="mt-1 text-base font-bold uppercase tracking-wide text-muted-foreground">{course.category}</p>}
                  {course.description && <p className="mt-2 line-clamp-2 text-base leading-6 text-muted-foreground">{course.description}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-base font-bold text-muted-foreground">
                    <span className="inline-flex items-center gap-2"><Layers size={18} className="text-primary dark:text-brand-300" />{course.modules ?? 0} módulos</span>
                    {course.syncModality && course.syncModality !== "none" && <span className="rounded-lg border border-border px-2.5 py-1">{syncLabel}</span>}
                  </div>
                  {course.publishedOffers && course.publishedOffers.length > 0 && (
                    <div className="mt-3 rounded-lg border border-primary/15 bg-primary/5 p-3 text-base text-brand-950 dark:border-brand-900/50 dark:bg-brand-950/20 dark:text-brand-100">
                      <div className="flex items-center gap-2 font-black">
                        <GraduationCap size={15} aria-hidden="true" />
                        {course.publishedOffers.length} {course.publishedOffers.length === 1 ? "oferta publicada" : "ofertas publicadas"}
                      </div>
                      <div className="mt-2 space-y-1">
                        {course.publishedOffers.slice(0, 2).map((offer) => (
                          <div key={offer.id} className="flex min-w-0 items-center gap-2">
                            <CalendarDays size={13} className="shrink-0" aria-hidden="true" />
                            <span className="truncate font-semibold">{offer.offerName} · {offer.academicTerm}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 flex-col gap-3 sm:w-52 sm:items-stretch">
                  <div className="flex items-center justify-between gap-3 sm:justify-end"><span className={`text-base font-black ${isCourseFree(course) ? "text-success-700 dark:text-success-300" : "text-warn-700 dark:text-warn-300"}`}>{isCourseFree(course) ? "Acesso gratuito" : `R$ ${Number(course.price || 0).toFixed(2).replace(".", ",")}`}</span>{hasAccess && <span className="rounded-lg bg-success-100 px-2.5 py-1 text-base font-black text-success-700 dark:text-success-300 dark:bg-success-950/60">{wasPurchased ? "Comprado" : "Acesso liberado"}</span>}</div>
                  <Link href={`/cursos/${course.id}`} className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 font-bold text-white transition hover:bg-primary/90 dark:bg-[#B5121B]">{hasAccess ? "Continuar curso" : "Ver Curso"}<ArrowRight size={18} /></Link>
                  {course.hasExternalEnvironment && <p className="text-center text-base font-semibold text-muted-foreground">Inclui acesso a ambiente externo autorizado</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpDown, Filter, Layers, Search, BookOpen } from "lucide-react";
import { WishlistToggle } from "@/components/course-engagement";
import { COURSE_TYPE_OPTIONS, getCourseTypeDefinition, getSyncModalityLabel, normalizeCourseType } from "@/lib/course-types";
import { CalendarDays, GraduationCap } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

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
  externalRedirectUrl?: string | null;
  syncModality?: string | null;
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
  const [selectedCourseType, setSelectedCourseType] = useState("all");
  const [selectedPrice, setSelectedPrice] = useState("all");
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
      const matchesCourseType = selectedCourseType === "all" || String(normalizeCourseType(course.courseType)) === selectedCourseType;
      const matchesPrice = selectedPrice === "all" || (selectedPrice === "free" ? course.isFree : !course.isFree);
      return matchesQuery && matchesLevel && matchesCategory && matchesCourseType && matchesPrice;
    }).sort((a, b) => {
      if (sortOrder === "title") return a.title.localeCompare(b.title, "pt-BR");
      if (sortOrder === "price-asc") return Number(a.price || 0) - Number(b.price || 0);
      if (sortOrder === "price-desc") return Number(b.price || 0) - Number(a.price || 0);
      return 0;
    });
  }, [courses, searchQuery, selectedLevel, selectedCategory, selectedCourseType, selectedPrice, sortOrder]);

  return (
    <>
      <div className="surface-card mb-10 p-5 sm:p-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-3.5 text-muted-foreground" size={19} />
          <label htmlFor="course-search" className="sr-only">Pesquisar cursos</label>
          <input
            id="course-search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Pesquisar por curso, nível ou categoria..."
            className="field-control h-12 pl-11 pr-4"
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1 text-xs font-black uppercase tracking-wide text-muted-foreground"><Filter size={14} aria-hidden="true" /> Nível</span>
          {["all", ...levels].map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setSelectedLevel(level)}
              aria-pressed={selectedLevel === level}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${selectedLevel === level ? "bg-primary text-white" : "border border-border bg-card text-muted-foreground hover:border-primary/25 hover:bg-primary/5 hover:text-primary"}`}
            >
              {level === "all" ? "Todos" : level}
            </button>
          ))}
          <span className="ml-2 mr-1 text-xs font-black uppercase tracking-wide text-muted-foreground">Tipo</span>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtros rápidos por tipo de curso">
            <button
              type="button"
              aria-pressed={selectedCourseType === "all"}
              onClick={() => setSelectedCourseType("all")}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${selectedCourseType === "all" ? "bg-primary text-white" : "border border-border bg-card text-muted-foreground hover:border-primary/25 hover:bg-primary/5 hover:text-primary"}`}
            >
              Todos
            </button>
            {COURSE_TYPE_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={selectedCourseType === String(option.id)}
                onClick={() => setSelectedCourseType(String(option.id))}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${selectedCourseType === String(option.id) ? option.className : "border-border bg-card text-muted-foreground hover:border-primary/25 hover:text-primary"}`}
              >
                {option.shortLabel}
              </button>
            ))}
          </div>
          {categories.length > 0 && (
            <>
              <span className="ml-2 mr-1 text-xs font-black uppercase tracking-wide text-muted-foreground">Categoria</span>
              <select
                value={selectedCategory}
                onChange={(event) => setSelectedCategory(event.target.value)}
                aria-label="Filtrar cursos por categoria"
                className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
              >
                <option value="all">Todas</option>
                {categories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </>
          )}
          <span className="ml-2 mr-1 text-xs font-black uppercase tracking-wide text-muted-foreground">Investimento</span>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por preço">
            {[{ id: "all", label: "Todos" }, { id: "free", label: "Gratuitos" }, { id: "paid", label: "Pagos" }].map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={selectedPrice === option.id}
                onClick={() => setSelectedPrice(option.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${selectedPrice === option.id ? "bg-primary text-white" : "border border-border bg-card text-muted-foreground hover:border-primary/25 hover:bg-primary/5 hover:text-primary"}`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h3 aria-live="polite" className="text-xl font-black text-foreground">
            {filteredCourses.length === courses.length ? `${courses.length} cursos` : `${filteredCourses.length} de ${courses.length} cursos`}
          </h3>
          <label className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
            <ArrowUpDown size={15} aria-hidden="true" />
            <span>Ordenar</span>
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
              aria-label="Ordenar cursos"
              className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-bold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
            >
              <option value="recommended">Recomendados</option>
              <option value="title">Ordem alfabética</option>
              <option value="price-asc">Menor preço</option>
              <option value="price-desc">Maior preço</option>
            </select>
          </label>
        </div>
        {(searchQuery || selectedLevel !== "all" || selectedCategory !== "all" || selectedCourseType !== "all" || selectedPrice !== "all" || sortOrder !== "recommended") && (
          <button type="button" onClick={() => { setSearchQuery(""); setSelectedLevel("all"); setSelectedCategory("all"); setSelectedCourseType("all"); setSelectedPrice("all"); setSortOrder("recommended"); }} className="self-start text-xs font-black uppercase tracking-wide text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:self-auto">Limpar filtros</button>
        )}
      </div>

      {filteredCourses.length === 0 ? (
        <EmptyState
          icon={<Search size={24} aria-hidden="true" />}
          title="Nenhum curso corresponde aos filtros atuais."
          description="Tente outro termo ou remova algum filtro."
          action={
            <button type="button" onClick={() => { setSearchQuery(""); setSelectedLevel("all"); setSelectedCategory("all"); setSelectedCourseType("all"); setSelectedPrice("all"); setSortOrder("recommended"); }} className="btn-primary inline-flex min-h-12 items-center justify-center text-sm">Ver todos os cursos</button>
          }
          className="px-6 py-16 text-center"
        />
      ) : (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((course) => {
            const hasAccess = enrolled.has(course.id);
            const courseType = getCourseTypeDefinition(course.courseType);
            const syncLabel = getSyncModalityLabel(course.syncModality);
            const wasPurchased = purchased.has(course.id);
            return (
              <article key={course.id} className="surface-card interactive-card group flex flex-col overflow-hidden">
                <div className="bg-primary text-white">
                  {course.imageUrl ? <img src={course.imageUrl} alt={`Capa do curso ${course.title}`} className="h-40 w-full object-cover" /> : <div className="h-3 bg-primary" />}
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap gap-2">
                          <span
                            aria-label={`Tipo de curso: ${courseType.label}`}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-wide shadow-sm ${courseType.className}`}
                          >
                            <BookOpen size={12} aria-hidden="true" /> {courseType.tag}
                          </span>
                          <span aria-label="Origem: Curso interno" className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-white">Curso interno</span>
                        </div>
                        <div className="mt-2 text-4xl font-black">{course.level}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-black">{course.isFree ? "Gratuito" : "Pago"}</span>
                        <WishlistToggle courseId={course.id} initialSaved={wishlist.has(course.id)} />
                      </div>
                    </div>
                    <h4 className="mt-2 text-2xl font-black">{course.title}</h4>
                    {course.category && <p className="mt-1 text-xs font-bold uppercase tracking-wide text-brand-100">{course.category}</p>}
                  </div>
                </div>
                <div className="flex flex-1 flex-col space-y-6 p-6 sm:p-8">
                  <p className="flex-1 text-muted-foreground">{course.description || "Curso estruturado de inglês com metodologia ESA."}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-muted-foreground">
                    <span className="inline-flex items-center gap-2"><Layers size={18} className="text-primary" />{course.modules ?? 0} módulos</span>
                    <span className="rounded-full border border-border px-2.5 py-1">{courseType.shortLabel}</span>
                    {courseType.supportsSync && <span className="rounded-full border border-border px-2.5 py-1">{syncLabel}</span>}
                  </div>
                  {course.publishedOffers && course.publishedOffers.length > 0 && (
                    <div className="rounded-2xl border border-primary/15 bg-primary/5 p-3 text-xs text-brand-950 dark:border-brand-900/50 dark:bg-brand-950/20 dark:text-brand-100">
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
                  <div className="space-y-3 border-t border-border/70 pt-6">
                    <div className="flex items-center justify-between gap-3"><span className={`text-sm font-black ${course.isFree ? "text-success-700" : "text-warn-700"}`}>{course.isFree ? "Acesso gratuito" : `R$ ${Number(course.price || 0).toFixed(2).replace(".", ",")}`}</span>{hasAccess && <span className="rounded-full bg-success-100 px-2.5 py-1 text-[11px] font-black text-success-700">{wasPurchased ? "Comprado" : "Acesso liberado"}</span>}</div>
                    <Link href={`/cursos/${course.id}`} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-bold text-white transition hover:bg-primary/90">{hasAccess ? "Continuar curso" : "Ver Curso"}<ArrowRight size={18} /></Link>
                    {course.externalRedirectUrl && (course.courseType === 1 || course.courseType === 4) && <p className="text-center text-[11px] font-semibold text-muted-foreground">Inclui acesso a ambiente externo autorizado</p>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

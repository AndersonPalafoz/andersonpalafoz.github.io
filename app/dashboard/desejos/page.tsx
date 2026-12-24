"use client";

import { useEffect, useMemo, useState } from "react";
import { Heart, Search, ShoppingCart, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { toast } from "sonner";
import { SavedMaterialsSection } from "@/components/saved-materials-section";
import { isCourseFree } from "@/lib/course-pricing";

type WishlistCourse = {
  id: number;
  title: string;
  level: string;
  category?: string | null;
  isFree: boolean;
  price: string | number | null;
  imageUrl?: string | null;
  description?: string | null;
};

type WishlistItem = {
  id: number;
  course: WishlistCourse | null;
};

function formatPrice(course: WishlistCourse) {
  return isCourseFree(course)
    ? "Gratuito"
    : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(course.price || 0));
}

export default function WishlistPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    fetch("/api/wishlist")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar a lista.");
        return data;
      })
      .then((data) => setItems(data.items || []))
      .catch((error) => { const message = error instanceof Error ? error.message : "Não foi possível carregar a lista."; setLoadError(message); toast.error(message); })
      .finally(() => setLoading(false));
  }, [reloadCount]);

  const categories = useMemo(() => {
    return ["all", ...Array.from(new Set(items.map((item) => item.course?.category || "Sem categoria")))];
  }, [items]);

  const filteredItems = items.filter((item) => {
    const course = item.course;
    if (!course) return false;
    const category = course.category || "Sem categoria";
    const matchesSearch = course.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === "all" || category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  async function remove(courseId: number, courseTitle: string) {
    setRemoving(courseId);
    try {
      const response = await fetch(`/api/wishlist?courseId=${courseId}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível remover o curso.");
      
      setItems((current) => current.filter((item) => item.course?.id !== courseId));
      toast.success(`Curso "${courseTitle}" removido dos seus cursos salvos.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao remover curso da lista.");
    } finally {
      setRemoving(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-8 bg-muted/60 pb-12 font-sans text-foreground dark:bg-background dark:text-foreground">
      <header className="border-b border-border pb-6 dark:border-border">
        <span className="section-kicker">Planejamento de estudos</span>
        <h1 className="mt-3 flex items-center gap-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground">
          <Heart className="fill-brand-600 text-primary" size={32} /> Meus cursos salvos
        </h1>
        <p className="mt-1 text-base text-muted-foreground dark:text-muted-foreground">Cursos e materiais que você quer estudar depois ficam guardados aqui.</p>
      </header>

      <section aria-label="Filtros da lista de desejos" className="flex flex-col items-center justify-between gap-4 rounded-lg border border-border bg-white p-4 shadow-sm dark:border-border dark:bg-card md:flex-row">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} aria-hidden="true" />
          <Input
            type="search"
            aria-label="Buscar cursos salvos por título"
            placeholder="Buscar por título..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="rounded-lg border-border pl-10 bg-background text-foreground"
          />
        </div>
        <div className="flex w-full flex-wrap gap-2 md:w-auto">
          {categories.map((category) => (
            <button
              type="button"
              aria-pressed={selectedCategory === category}
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`min-h-11 rounded-lg px-4 py-2 text-base font-bold transition ${
                selectedCategory === category
                  ? "bg-primary text-white shadow-sm"
                  : "bg-muted text-muted-foreground dark:text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {category === "all" ? "Todas as categorias" : category}
            </button>
          ))}
        </div>
      </section>

      {loading ? (
        <div role="status" aria-live="polite" className="flex items-center justify-center gap-2 rounded-lg border border-border bg-white p-12 text-base font-semibold text-muted-foreground dark:border-border dark:bg-card">
          <Loader2 className="animate-spin text-primary" size={24} aria-hidden="true" /> Carregando seus cursos salvos…
        </div>
      ) : loadError ? (
        <div role="alert" className="empty-state p-6 sm:p-10"><h2 className="text-lg font-black text-foreground">Não foi possível carregar seus cursos salvos</h2><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">{loadError} Isso não quer dizer que a lista esteja vazia.</p><button type="button" onClick={() => { setLoading(true); setLoadError(null); setReloadCount((count) => count + 1); }} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Tentar novamente</button></div>
      ) : filteredItems.length === 0 ? (
        <div className="empty-state p-6 sm:p-10"><h2 className="text-lg font-black text-foreground">{items.length === 0 ? "Você ainda não tem cursos salvos" : "Nenhum curso salvo para estes filtros"}</h2><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">{items.length === 0 ? "Salve um curso do catálogo para estudar depois; ele aparece aqui." : "Tente outro título ou volte para todas as categorias."}</p>{items.length === 0 ? <Link href="/cursos" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Explorar cursos</Link> : <button type="button" onClick={() => { setSearchTerm(""); setSelectedCategory("all"); }} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Limpar filtros</button>}</div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map(({ id, course }) => course && (
            <article key={id} className="group flex flex-col justify-between overflow-hidden rounded-lg border border-border bg-white dark:border-border dark:bg-card shadow-sm transition hover:shadow-sm">
              <div>
                <div className="relative h-48 overflow-hidden bg-primary/5 dark:bg-brand-950/20">
                  {course.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={course.imageUrl} alt={`Capa do curso ${course.title}`} width={640} height={384} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-primary">
                      <Heart size={42} />
                    </div>
                  )}
                  <button
                    onClick={() => void remove(course.id, course.title)}
                    disabled={removing === course.id}
                    aria-label={`Remover ${course.title}`}
                    className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-lg border-2 border-[#8F0E15] bg-background/95 text-[#8F0E15] shadow-sm transition hover:bg-[#8F0E15] hover:text-white disabled:opacity-50"
                  >
                    {removing === course.id ? <Loader2 className="animate-spin" size={18} /> : <Trash2 size={18} aria-hidden="true" />}
                  </button>
                  <span className="absolute bottom-3 left-3 rounded-lg bg-black/70 px-3 py-1 text-base font-bold text-white">
                    {course.level}
                  </span>
                </div>
                <div className="space-y-3 p-6">
                  <h2 className="break-words text-lg font-black leading-snug text-foreground">{course.title}</h2>
                  <p className="line-clamp-2 text-base text-muted-foreground dark:text-muted-foreground">{course.description || "Curso de inglês que eu preparo para você."}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border p-6 pt-4">
                <span className="font-black text-foreground">{formatPrice(course)}</span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => void remove(course.id, course.title)}
                    disabled={removing === course.id}
                    className="min-h-11 rounded-lg text-base gap-1"
                  >
                    {removing === course.id ? <Loader2 className="animate-spin" size={13} /> : <Trash2 size={13} />} Remover
                  </Button>
                  <Button asChild size="sm" className="min-h-11 gap-1 rounded-lg bg-primary text-base text-white hover:bg-[#8F0E15]">
                    <Link href={`/cursos/${course.id}`}>
                      {isCourseFree(course) ? "Ver curso" : "Comprar Agora"} <ShoppingCart size={14} aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <SavedMaterialsSection />
    </main>
  );
}

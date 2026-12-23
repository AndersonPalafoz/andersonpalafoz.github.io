"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Heart, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";

interface SavedMaterialItem {
  materialId: number;
  material: { id: number; title: string; description: string | null; category: string; level: string } | null;
}

export function SavedMaterialsSection() {
  const [items, setItems] = useState<SavedMaterialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [removing, setRemoving] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const response = await fetch("/api/materials/saved", { cache: "no-store" });
        if (response.status === 401) return;
        if (!response.ok) throw new Error("Não foi possível carregar os materiais salvos.");
        const data = await response.json();
        if (!cancelled) setItems(data.items || []);
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : "Erro ao carregar materiais salvos.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [reloadKey]);

  async function remove(materialId: number) {
    setRemoving(materialId);
    try {
      const response = await fetch(`/api/materials/saved?materialId=${materialId}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Não foi possível remover o material salvo.");
      setItems((current) => current.filter((item) => item.materialId !== materialId));
      toast.success("Material removido dos salvos.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao remover material.");
    } finally {
      setRemoving(null);
    }
  }

  const header = (
    <div className="flex items-center gap-3"><Heart className="fill-brand-600 text-primary" size={24} /><div><h2 id="saved-materials-title" className="text-2xl font-extrabold text-foreground">Materiais salvos</h2><p className="text-base text-muted-foreground">Conteúdos guardados para estudar depois.</p></div></div>
  );

  if (loading) return <section className="mt-10 space-y-4" aria-labelledby="saved-materials-title">{header}<div role="status" aria-live="polite" className="flex items-center gap-2 rounded-2xl border border-border bg-white p-6 text-base font-semibold text-muted-foreground dark:bg-card"><Loader2 className="animate-spin text-primary" size={20} aria-hidden="true" /> Carregando materiais salvos…</div></section>;

  if (loadError) {
    return (
      <section className="mt-10 space-y-4" aria-labelledby="saved-materials-title">
        {header}
        <div className="rounded-2xl border border-border bg-white p-6 dark:bg-card" role="alert">
          <p className="text-base text-foreground">{loadError}</p>
          <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 py-2 text-base font-bold text-white hover:bg-primary/90">
            <RotateCcw size={18} /> Tentar novamente
          </button>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="mt-10 space-y-4" aria-labelledby="saved-materials-title">
        {header}
        <div className="empty-state p-6 text-base text-muted-foreground sm:p-8"><p>Você ainda não tem materiais salvos.</p><Link href="/dashboard/biblioteca" className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Ver a biblioteca</Link></div>
      </section>
    );
  }

  return (
    <section className="mt-10 space-y-4" aria-labelledby="saved-materials-title">
      {header}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map(({ materialId, material }) => material && (
          <article key={materialId} className="flex flex-col justify-between rounded-2xl border border-border bg-white p-5 shadow-sm dark:bg-card">
            <div><div className="mb-3 flex items-center justify-between gap-2"><span className="rounded-full bg-primary/5 px-2.5 py-1 text-base font-bold text-primary">{material.level}</span><span className="min-w-0 break-words text-right text-base font-semibold uppercase text-muted-foreground">{material.category}</span></div><h3 className="break-words font-extrabold leading-snug text-foreground">{material.title}</h3><p className="mt-2 line-clamp-2 text-base text-muted-foreground">{material.description || "Material didático salvo para consulta posterior."}</p></div>
            <div className="mt-5 flex items-center justify-between gap-2"><Link href={`/materiais/${material.id}`} className="inline-flex min-h-11 items-center gap-1 text-base font-bold text-primary hover:underline"><BookOpen size={18} /> Ver material</Link><button type="button" onClick={() => remove(materialId)} disabled={removing === materialId} aria-label={`Remover ${material.title} dos salvos`} className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 py-2 text-base font-bold text-muted-foreground hover:bg-muted disabled:opacity-60">{removing === materialId ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />} Remover</button></div>
          </article>
        ))}
      </div>
    </section>
  );
}

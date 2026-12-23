"use client";

import { useState } from "react";
import { Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";

export function SaveMaterialButton({ materialId, initialSaved = false }: { materialId: number; initialSaved?: boolean }) {
  const [saved, setSaved] = useState(initialSaved);
  const [loading, setLoading] = useState(false);

  async function toggleSaved() {
    if (loading) return;
    setLoading(true);
    try {
      const response = await fetch(saved ? `/api/materials/saved?materialId=${materialId}` : "/api/materials/saved", {
        method: saved ? "DELETE" : "POST",
        headers: saved ? undefined : { "Content-Type": "application/json" },
        body: saved ? undefined : JSON.stringify({ materialId }),
      });
      const payload = await response.json().catch(() => null);
      if (response.status === 401) throw new Error("Entre na sua conta para salvar materiais.");
      if (!response.ok) throw new Error(payload?.error || "Não foi possível atualizar seus materiais salvos.");
      const nextSaved = !saved;
      setSaved(nextSaved);
      toast.success(nextSaved ? "Material salvo para depois." : "Material removido dos salvos.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar o material.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggleSaved}
      disabled={loading}
      aria-label={saved ? "Remover material dos salvos" : "Salvar material para depois"}
      aria-pressed={saved}
      title={saved ? "Remover dos salvos" : "Salvar para depois"}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-white text-primary shadow-sm transition hover:border-primary hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-60 dark:border-border dark:bg-card dark:hover:bg-primary/15"
    >
      {loading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Heart size={16} className={saved ? "fill-brand-600" : ""} aria-hidden="true" />}
    </button>
  );
}

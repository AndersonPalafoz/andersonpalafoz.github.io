"use client";

import { useState } from "react";
import { ExternalLink, FileText } from "lucide-react";

/** Prévia sob demanda: capa/poster primeiro, iframe só após o toque (A14/dados móveis). */
export function MaterialPdfPreview({ previewUrl, title, coverUrl }: { previewUrl: string; title: string; coverUrl?: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="surface-card overflow-hidden" aria-label="Visualizador do PDF">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/60 px-4 py-3 dark:bg-background">
        <span className="inline-flex items-center gap-2 text-base font-bold text-foreground"><FileText size={18} aria-hidden="true" className="text-primary dark:text-brand-300" /> Leitura prévia do PDF</span>
        <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-base font-bold text-foreground hover:bg-muted">Abrir em nova guia <ExternalLink size={16} aria-hidden="true" /></a>
      </div>
      {open ? (
        <iframe src={previewUrl} title={`Visualização de ${title}`} className="h-[min(78dvh,760px)] min-h-[28rem] w-full bg-white" loading="lazy" />
      ) : (
        <div className="grid gap-4 bg-muted/40 p-4 dark:bg-background sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-center sm:p-6">
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- capa de material com URL livre cadastrada, fora da allowlist do next/image
            <img src={coverUrl} alt={`Capa de ${title}`} className="mx-auto aspect-[3/4] w-36 rounded-lg object-cover shadow-md sm:w-40" loading="lazy" />
          ) : <div className="mx-auto flex aspect-[3/4] w-36 items-center justify-center rounded-lg border-2 border-dashed border-border bg-card text-primary sm:w-40"><FileText size={44} aria-hidden="true" /></div>}
          <div className="min-w-0 text-center sm:text-left">
            <h2 className="break-words text-xl font-black text-foreground">{title}</h2>
            <p className="mt-2 text-base leading-7 text-muted-foreground">Veja o PDF aqui mesmo, com zoom do visualizador, ou abra em nova guia para ler em tela cheia.</p>
            <button type="button" onClick={() => setOpen(true)} className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Ver prévia</button>
          </div>
        </div>
      )}
    </section>
  );
}

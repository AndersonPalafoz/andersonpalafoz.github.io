"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";

export default function ExternalClassesError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-screen bg-muted/60 dark:bg-background px-4 py-12 text-foreground dark:text-foreground">
      <section role="alert" aria-live="assertive" className="mx-auto flex max-w-xl flex-col items-center rounded-lg border border-primary/25 bg-white p-8 text-center shadow-sm dark:border-primary/30 dark:bg-card sm:p-10">
        <div className="rounded-lg bg-primary/10 p-3 text-primary dark:bg-brand-950/60 dark:text-brand-300">
          <AlertTriangle size={28} aria-hidden="true" />
        </div>
        <p className="mt-5 text-xs font-black uppercase tracking-[0.18em] text-primary dark:text-brand-300">Falha na área de turmas externas</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight">Não foi possível exibir este painel</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground dark:text-muted-foreground">Ocorreu uma falha inesperada ao montar a página. Seus dados não foram apagados. Tente carregar novamente; se o problema continuar, volte ao painel e registre o horário do erro.</p>
        <div className="mt-7 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
          <button type="button" onClick={() => reset()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-bold text-white transition hover:bg-[#8F0E15] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 dark:focus:ring-offset-stone-800">
            <RefreshCw size={16} aria-hidden="true" /> Tentar novamente
          </button>
          <Link href="/professor" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 py-3 text-sm font-bold text-foreground transition hover:bg-muted/60 focus:outline-none focus:ring-2 focus:ring-primary dark:border-border dark:text-muted-foreground dark:hover:bg-stone-800">
            <ArrowLeft size={16} aria-hidden="true" /> Voltar ao painel
          </Link>
        </div>
      </section>
    </main>
  );
}

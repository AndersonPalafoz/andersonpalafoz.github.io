"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Compass, Loader2, ShieldAlert } from "lucide-react";

type Recommendation = {
  id: string;
  topic: string;
  reason: string;
  suggestedAction: string;
  targetUrl: string;
  priority: "high" | "medium";
  level?: string | null;
  sourceActivityId: number;
  sourceScore?: number | null;
};

export default function AdaptiveLearningPage() {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [sourceCount, setSourceCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    fetch("/api/dashboard/trilha", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Não foi possível carregar a trilha.");
        if (!cancelled) { setRecommendations(payload.recommendations || []); setSourceCount(payload.sourceCount || 0); }
      })
      .catch((requestError: unknown) => {
        if (!cancelled && !(requestError instanceof DOMException && requestError.name === "AbortError")) setError(true);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; controller.abort(); };
  }, [retryCount]);

  if (loading) return <main role="status" aria-live="polite" className="flex min-h-48 items-center justify-center gap-2 bg-muted/60 p-10 text-sm text-muted-foreground dark:bg-background dark:text-muted-foreground"><Loader2 className="animate-spin" size={18} aria-hidden="true" /> Consultando seu histórico real…</main>;
  if (error) return <main className="mx-auto flex max-w-5xl flex-col gap-4 rounded-3xl border border-warn-200 bg-warn-50 p-6 text-sm text-warn-900 dark:border-warn-900/60 dark:bg-warn-950/20 dark:text-warn-200 sm:flex-row sm:items-center sm:justify-between"><p role="alert">Não foi possível carregar as recomendações baseadas no seu histórico.</p><button type="button" onClick={() => { setError(false); setLoading(true); setRetryCount((count) => count + 1); }} className="min-h-11 rounded-xl border border-warn-300 px-4 font-bold transition hover:bg-warn-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warn-600 focus-visible:ring-offset-2 dark:border-warn-800 dark:hover:bg-warn-900/40">Tentar novamente</button></main>;

  return (
    <main className="mx-auto max-w-5xl space-y-8 bg-muted/60 px-4 py-8 font-sans text-foreground dark:bg-background dark:text-foreground">
      <header className="rounded-3xl border border-border bg-stone-800 p-6 text-white shadow-xl dark:border-border dark:bg-background sm:p-8"><div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-black uppercase tracking-[0.16em]"><Compass size={15} aria-hidden="true" /> Trilha baseada no seu histórico</div><h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Revisões recomendadas</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-white/90">As sugestões abaixo só aparecem quando há atividades ou notas reais registradas na sua conta que justificam uma revisão.</p><div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold"><BookOpen size={15} aria-hidden="true" /> {sourceCount} registro(s) analisado(s)</div></header>

      {recommendations.length === 0 ? <section className="rounded-3xl border border-dashed border-border bg-white p-10 text-center dark:border-border dark:bg-card"><ShieldAlert aria-hidden="true" className="mx-auto text-muted-foreground dark:text-muted-foreground" size={28} /><h2 className="mt-4 text-lg font-black text-foreground dark:text-foreground">Ainda não há recomendações baseadas em dados</h2><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground dark:text-muted-foreground">Nenhuma atividade pendente ou nota abaixo do limite de revisão foi encontrada nos registros da sua conta. A trilha não cria sugestões genéricas.</p></section> : <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="text-xl font-black text-foreground dark:text-foreground">Recomendações encontradas</h2><span className="rounded-full bg-muted px-3 py-1 text-xs font-bold text-muted-foreground dark:text-muted-foreground">{recommendations.length} item(ns)</span></div><div className="grid gap-4">{recommendations.map((recommendation) => <article key={recommendation.id} className="surface-card flex flex-col items-start justify-between gap-5 p-6 md:flex-row md:items-center"><div className="min-w-0 flex-1 space-y-2"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${recommendation.priority === "high" ? "bg-primary/10 text-primary dark:bg-red-950/60 dark:text-red-300" : "bg-warn-100 text-warn-800 dark:bg-warn-950/60 dark:text-warn-300"}`}>Prioridade {recommendation.priority === "high" ? "alta" : "média"}</span>{recommendation.level && <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground dark:text-muted-foreground">Nível {recommendation.level}</span>}{recommendation.sourceScore != null && <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground dark:text-muted-foreground">Nota registrada: {recommendation.sourceScore}%</span>}</div><h3 className="text-base font-black text-foreground dark:text-foreground">{recommendation.topic}</h3><p className="text-xs leading-5 text-muted-foreground dark:text-muted-foreground">{recommendation.reason}</p><p className="text-xs font-semibold text-foreground dark:text-foreground">Próxima ação: {recommendation.suggestedAction}</p></div><Link href={recommendation.targetUrl} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-black text-white transition hover:bg-primary/90">Abrir curso <ArrowRight size={14} /></Link></article>)}</div>      </section>}
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Compass, Loader2 } from "lucide-react";
import { PanelEmptyState, PanelErrorState } from "@/components/panel-state";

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
  if (error) return <main className="mx-auto max-w-5xl"><PanelErrorState message="Não foi possível carregar as recomendações baseadas no seu histórico." onRetry={() => { setError(false); setLoading(true); setRetryCount((count) => count + 1); }} /></main>;

  return (
    <main className="mx-auto max-w-5xl space-y-8 bg-muted/60 px-4 py-8 font-sans text-foreground dark:bg-background dark:text-foreground">
      <header className="dashboard-hero rounded-lg p-6 sm:p-8"><div className="section-kicker"><Compass size={15} aria-hidden="true" /> Baseada no seu histórico</div><h1 className="mt-4 text-3xl font-black tracking-tight text-foreground sm:text-4xl">Revisões recomendadas</h1><p className="mt-3 max-w-2xl text-base leading-6 text-muted-foreground">As sugestões abaixo só aparecem quando há atividades ou notas reais registradas na sua conta que justificam uma revisão.</p><div className="badge-red mt-5"><BookOpen size={15} aria-hidden="true" /> {sourceCount} {sourceCount === 1 ? "registro analisado" : "registros analisados"}</div></header>

      {recommendations.length === 0 ? <PanelEmptyState title="Ainda não há recomendações baseadas em dados" description="Nenhuma atividade pendente ou nota abaixo do limite de revisão foi encontrada nos registros da sua conta. A trilha não cria sugestões genéricas. Continue pelas suas atividades ou por um curso ativo." action={<span className="flex flex-col justify-center gap-3 sm:flex-row"><Link href="/dashboard/atividades" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Ver atividades</Link><Link href="/dashboard/cursos" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Meus cursos</Link></span>} /> : <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-black text-foreground dark:text-foreground">Recomendações encontradas</h2><span className="rounded-lg bg-muted px-3 py-1 text-base font-bold text-muted-foreground dark:text-muted-foreground">{recommendations.length} {recommendations.length === 1 ? "item" : "itens"}</span></div><div className="grid gap-4">{recommendations.map((recommendation) => <article key={recommendation.id} className="surface-card flex flex-col items-start justify-between gap-5 p-5 sm:p-6 md:flex-row md:items-center"><div className="min-w-0 flex-1 space-y-2"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-lg px-2.5 py-1 text-base font-black uppercase ${recommendation.priority === "high" ? "bg-primary/10 text-primary dark:bg-brand-950/60 dark:text-brand-300" : "bg-warn-100 text-warn-800 dark:bg-warn-950/60 dark:text-warn-300"}`}>Prioridade {recommendation.priority === "high" ? "alta" : "média"}</span>{recommendation.level && <span className="rounded-lg bg-muted px-2.5 py-1 text-base font-bold text-muted-foreground dark:text-muted-foreground">Nível {recommendation.level}</span>}{recommendation.sourceScore != null && <span className="rounded-lg bg-muted px-2.5 py-1 text-base font-bold text-muted-foreground dark:text-muted-foreground">Nota registrada: {recommendation.sourceScore}%</span>}</div><h3 className="text-base font-black text-foreground dark:text-foreground">{recommendation.topic}</h3><p className="break-words text-base leading-6 text-muted-foreground dark:text-muted-foreground">{recommendation.reason}</p><p className="break-words text-base font-semibold text-foreground dark:text-foreground">Próxima ação: {recommendation.suggestedAction}</p></div><Link href={recommendation.targetUrl} className="w-full sm:w-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Abrir curso <ArrowRight size={16} aria-hidden="true" /></Link></article>)}</div>      </section>}
    </main>
  );
}

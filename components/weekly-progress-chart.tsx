"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, BarChart3, BookOpen, Loader2 } from "lucide-react";

interface DaySummary {
  key: string;
  label: string;
  lessons: number;
  activities: number;
}

interface WeeklySummary {
  days: DaySummary[];
  totals: { lessons: number; activities: number };
}

export function WeeklyProgressChart() {
  const [summary, setSummary] = useState<WeeklySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [traditionalMode, setTraditionalMode] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setTraditionalMode(window.localStorage.getItem("ap_traditional_mode") === "true");
      void (async () => {
        try {
          const response = await fetch("/api/dashboard/weekly-summary", { cache: "no-store", signal: controller.signal });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "Falha ao carregar o progresso semanal.");
          if (!controller.signal.aborted) setSummary(payload);
        } catch {
          if (!controller.signal.aborted) setSummary(null);
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      })();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [reloadCount]);

  const total = useMemo(() => summary ? summary.totals.lessons + summary.totals.activities : 0, [summary]);
  const max = useMemo(() => summary ? Math.max(...summary.days.map((day) => day.lessons + day.activities), 1) : 1, [summary]);

  if (loading) {
    return <div role="status" aria-live="polite" className="surface-card flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="animate-spin" size={18} aria-hidden="true" /> Carregando progresso real…</div>;
  }

  if (!summary) {
    return <div role="alert" className="surface-card flex flex-col gap-4 p-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between"><p>O progresso semanal não está disponível neste momento. Isso não quer dizer que não haja conclusões registradas.</p><button type="button" onClick={() => { setLoading(true); setReloadCount((count) => count + 1); }} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Tentar novamente</button></div>;
  }

  if (traditionalMode) {
    return (
      <section className="surface-card space-y-3 p-6 sm:p-8" aria-labelledby="traditional-progress-title">
        <span className="eyebrow">Modo Tradicional Ativo</span>
        <h2 id="traditional-progress-title" className="text-xl font-black text-foreground">Registro de atividades concluídas</h2>
        <p className="text-sm leading-6 text-muted-foreground">{total === 0 ? "Nenhuma conclusão foi registrada nesta semana." : `${total} conclusão(ões) foram registradas nesta semana.`}</p>
      </section>
    );
  }

  return (
    <section className="surface-card space-y-6 p-6 sm:p-8" aria-labelledby="real-progress-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <span className="eyebrow inline-flex items-center gap-1.5 text-primary"><Activity size={15} /> Progresso persistido</span>
          <h2 id="real-progress-title" className="mt-1 text-xl font-black text-foreground">Evolução semanal real</h2>
          <p className="text-xs leading-5 text-muted-foreground">O gráfico é calculado a partir das conclusões registradas no banco de dados.</p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-primary/25 bg-primary/5 px-3.5 py-2 text-xs font-black text-primary dark:border-primary/30 dark:bg-brand-950/30 dark:text-brand-200"><BarChart3 size={16} /> {total} conclusão(ões)</div>
      </div>

      {total === 0 ? (
        <div className="empty-state"><BookOpen className="mx-auto text-muted-foreground" size={24} /><p className="mt-3 text-sm font-bold text-foreground">Sem dados de progresso nesta semana.</p><p className="mt-1 text-xs text-muted-foreground">As barras aparecerão depois que uma aula ou atividade for concluída.</p></div>
      ) : (
        <div role="list" aria-label="Conclusões por dia nesta semana" className="grid h-48 grid-cols-7 items-end gap-2 rounded-2xl border border-border bg-muted/30 p-4 sm:gap-3 sm:p-6">
          {summary.days.map((day) => {
            const count = day.lessons + day.activities;
            const height = count === 0 ? 8 : Math.max(15, (count / max) * 100);
            return (
              <div key={day.key} role="listitem" aria-label={`${day.label}: ${day.lessons} aulas e ${day.activities} atividades concluídas`} className="flex h-full flex-col items-center justify-end gap-2"><span className="text-[10px] font-black text-foreground">{count}</span><div className="flex h-full w-full max-w-9 items-end overflow-hidden rounded-xl bg-background"><div className={`w-full rounded-xl ${count > 0 ? "bg-primary" : "bg-muted"}`} style={{ height: `${height}%` }} /></div><span className="text-[11px] font-bold text-muted-foreground">{day.label}</span></div>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div className="rounded-2xl border border-border bg-background p-4"><p className="text-2xl font-black text-foreground">{summary.totals.lessons}</p><p className="text-xs font-semibold text-muted-foreground">Aulas concluídas</p></div><div className="rounded-2xl border border-border bg-background p-4"><p className="text-2xl font-black text-foreground">{summary.totals.activities}</p><p className="text-xs font-semibold text-muted-foreground">Atividades concluídas</p></div></div>
    </section>
  );
}

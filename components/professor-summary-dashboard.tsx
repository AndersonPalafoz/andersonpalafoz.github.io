"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquare, BarChart3, Loader2, ExternalLink, CheckCircle2, AlertCircle, Award, Mic2, Users } from "lucide-react";
import { toast } from "sonner";

interface PendingQuestion {
  id: number;
  content: string;
  createdAt: string;
  materialId: number;
  materialTitle: string;
  student: {
    id: number;
    name: string | null;
    email: string | null;
    avatarUrl: string | null;
  };
}

interface ClassAverage {
  id: number;
  name: string;
  institution: string;
  averageScore: number | null;
  gradesCount: number;
}

export function ProfessorSummaryDashboard() {
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<PendingQuestion[]>([]);
  const [classes, setClasses] = useState<ClassAverage[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async (signal?: AbortSignal) => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/professor/resumo", { cache: "no-store", signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao carregar resumo do professor.");
      if (!signal?.aborted) {
        setQuestions(data.pendingQuestions || []);
        setClasses(data.classAverages || []);
      }
    } catch (err) {
      if (signal?.aborted) return;
      const message = err instanceof Error ? err.message : "Falha ao carregar painel de resumo.";
      setError(message);
      toast.error(message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => { void loadSummary(controller.signal); }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadSummary]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 p-10 sm:p-16 rounded-lg border border-border bg-card shadow-sm text-primary" role="status" aria-busy="true">
        <Loader2 className="animate-spin" size={32} aria-hidden="true" />
        <p className="text-base font-semibold text-muted-foreground">Carregando resumo do professor…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-primary/25 bg-primary/5 p-6 text-center text-brand-900 dark:border-primary/30 dark:bg-brand-950/30 dark:text-brand-200">
        <AlertCircle className="mx-auto mb-2 text-primary" size={32} />
        <p className="font-bold">Não foi possível carregar o resumo do professor.</p>
        <p className="mt-1 break-words text-base">{error}</p>
        <button
          type="button"
          onClick={() => void loadSummary()}
          className="mt-4 inline-flex min-h-11 items-center rounded-full bg-primary px-4 py-2 text-base font-bold text-white transition hover:bg-primary/90"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-lg border border-primary/25 bg-brand-50 p-5 shadow-[0_18px_45px_rgba(220,38,38,0.08)] dark:border-brand-900/40 dark:bg-primary/10 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-primary">Fila de trabalho docente</p><h2 className="mt-1 text-xl font-black text-foreground">Prioridades da sua área</h2><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Acesse diretamente os fluxos que mais exigem uma decisão pedagógica.</p></div>
          <span className="w-fit rounded-full border border-primary/25 bg-background/80 px-3 py-1 text-[10px] font-black text-primary dark:border-brand-900/50 dark:text-brand-300">{questions.length + classes.length} sinal(is) no resumo</span>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/professor/turmas-externas" className="group rounded-2xl border border-primary/25 bg-card/80 p-4 transition hover:shadow-md dark:border-brand-900/50 dark:bg-card/70"><div className="flex items-center justify-between"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-brand-950/50 dark:text-brand-300"><MessageSquare size={17} /></span><span className="text-2xl font-black text-foreground">{questions.length}</span></div><p className="mt-3 text-sm font-black text-foreground">Responder dúvidas</p><span className="mt-1 block text-[11px] text-muted-foreground">Materiais e turmas</span><span className="mt-3 inline-flex items-center gap-1 text-[11px] font-black text-primary">Abrir fila <ExternalLink size={12} /></span></Link>
          <Link href="/professor/progresso-aulas" className="group rounded-2xl border border-brand-100 bg-card/80 p-4 transition hover:shadow-md dark:border-stone-800/50 dark:bg-card/70"><div className="flex items-center justify-between"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-stone-900/50 dark:text-brand-200"><Mic2 size={17} /></span><span className="text-[10px] font-black uppercase tracking-wide text-brand-700 dark:text-brand-200">Revisão</span></div><p className="mt-3 text-sm font-black text-foreground">Aulas & speaking</p><span className="mt-1 block text-[11px] text-muted-foreground">Avalie progresso e feedback</span><span className="mt-3 inline-flex items-center gap-1 text-[11px] font-black text-brand-700 dark:text-brand-300">Abrir área <ExternalLink size={12} /></span></Link>
          <Link href="/professor/turmas-externas" className="group rounded-2xl border border-brand-100 bg-card/80 p-4 transition hover:shadow-md dark:border-stone-800/50 dark:bg-card/70"><div className="flex items-center justify-between"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-stone-900/50 dark:text-brand-200"><Users size={17} /></span><span className="text-2xl font-black text-foreground">{classes.length}</span></div><p className="mt-3 text-sm font-black text-foreground">Acompanhar turmas</p><span className="mt-1 block text-[11px] text-muted-foreground">Médias e frequência</span><span className="mt-3 inline-flex items-center gap-1 text-[11px] font-black text-brand-700">Ver turmas <ExternalLink size={12} /></span></Link>
          <Link href="/professor/certificados" className="group rounded-2xl border border-warn-200 bg-card/80 p-4 transition hover:shadow-md dark:border-warn-900/50 dark:bg-card/70"><div className="flex items-center justify-between"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-warn-100 text-warn-700 dark:bg-warn-950/50 dark:text-warn-300"><Award size={17} /></span><span className="text-[10px] font-black uppercase tracking-wide text-warn-700 dark:text-warn-300">Operação</span></div><p className="mt-3 text-sm font-black text-foreground">Certificados emitidos</p><span className="mt-1 block text-[11px] text-muted-foreground">Consultar e baixar PDFs</span><span className="mt-3 inline-flex items-center gap-1 text-[11px] font-black text-warn-700 dark:text-warn-300">Abrir área <ExternalLink size={12} /></span></Link>
        </div>
      </section>

      {/* Listagem de Dúvidas Pendentes */}
      <div className="rounded-lg border border-border dark:border-border bg-white dark:bg-card p-6 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border dark:border-border pb-4">
          <div>
            <h3 className="font-bold text-foreground dark:text-foreground text-base">Últimas Dúvidas nos Materiais</h3>
            <p className="text-xs text-muted-foreground">Acesse diretamente o material para responder à dúvida do aluno.</p>
          </div>
          <Link href="/professor/turmas-externas" className="inline-flex min-h-11 items-center text-base font-bold text-primary hover:underline">
            Gerenciar turmas e notas
          </Link>
        </div>

        {questions.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <CheckCircle2 className="mx-auto text-success-500 mb-2" size={32} />
            <p className="text-xs font-bold text-foreground dark:text-muted-foreground">Nenhuma dúvida pendente no momento!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {questions.map((q) => (
              <div key={q.id} className="rounded-2xl border border-border dark:border-border bg-muted/50 dark:bg-muted/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="break-all text-base font-bold text-foreground dark:text-foreground">{q.student.name || q.student.email || "Aluno(a)"}</span>
                    <span className="break-words text-base bg-primary/10 dark:bg-brand-950/60 text-primary dark:text-brand-300 px-2 py-0.5 rounded-full font-bold">Material: {q.materialTitle}</span>
                  </div>
                  <p className="break-words text-base text-muted-foreground dark:text-muted-foreground">&ldquo;{q.content}&rdquo;</p>
                  <time className="text-[10px] text-muted-foreground">{new Date(q.createdAt).toLocaleString("pt-BR")}</time>
                </div>
                <Link
                  href={`/materiais/${q.materialId}`}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-base font-bold text-white transition hover:bg-primary/90 shrink-0"
                >
                  Responder <ExternalLink size={13} />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Médias de Notas por Turma */}
      <div className="rounded-lg border border-border dark:border-border bg-white dark:bg-card p-6 shadow-sm space-y-6">
        <div className="border-b border-border dark:border-border pb-4">
          <h3 className="font-bold text-foreground dark:text-foreground text-base">Média de Notas por Turma Externa</h3>
          <p className="text-xs text-muted-foreground">Visão consolidada do desempenho acadêmico das turmas parceiras e institucionais.</p>
        </div>

        {classes.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <AlertCircle className="mx-auto text-warn-500 mb-2" size={32} />
            <p className="text-xs font-bold text-foreground dark:text-muted-foreground">Nenhuma turma externa cadastrada.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {classes.map((cls) => (
              <div key={cls.id} className="rounded-2xl border border-border dark:border-border bg-muted/50 dark:bg-muted/40 p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="break-words text-base font-black uppercase tracking-wider text-primary">{cls.institution}</span>
                    <h4 className="break-words font-black text-foreground dark:text-foreground text-base">{cls.name}</h4>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="text-2xl font-black text-foreground dark:text-foreground">{cls.averageScore === null ? "—" : cls.averageScore}</span>
                    <span className="block text-[10px] text-muted-foreground">{cls.gradesCount} notas lançadas</span>
                  </div>
                </div>
                <div className="h-2 w-full rounded-full bg-muted dark:bg-muted overflow-hidden" role="progressbar" aria-valuenow={cls.averageScore === null ? 0 : Math.min(Math.max((cls.averageScore / 10) * 100, 0), 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Média de ${cls.name}`}>
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${cls.averageScore === null ? 0 : Math.min(Math.max((cls.averageScore / 10) * 100, 0), 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

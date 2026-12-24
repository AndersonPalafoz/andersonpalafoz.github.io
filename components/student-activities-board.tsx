"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Clock3, FileCheck2, Filter, MessageSquare, Search } from "lucide-react";
import { WordLookup } from "@/components/word-lookup";
import { parseStructuredFeedback } from "@/lib/feedback-structure";
import { activityDescriptionText } from "@/lib/activity-text";

type ActivityStatus = "completed" | "in_progress" | "pending";

export type StudentActivityItem = {
  id: number;
  title: string;
  description: string | null;
  dueDate: string | null;
  courseId: number | null;
  status: ActivityStatus;
  score: number | null;
  teacherFeedback: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  skill?: string | null;
};

const skillLabel: Record<string, string> = {
  writing: "Writing",
  speaking: "Speaking",
  listening: "Listening",
  quiz: "Quiz",
  exercise: "Exercício",
  assignment: "Tarefa",
};

const statusMeta: Record<ActivityStatus, { label: string; className: string }> = {
  pending: { label: "Pendente", className: "bg-warn-100 text-warn-800 dark:bg-warn-950/50 dark:text-warn-200" },
  in_progress: { label: "Em andamento", className: "bg-brand-50 text-stone-800 dark:bg-stone-900/50 dark:text-brand-100" },
  completed: { label: "Concluída", className: "bg-success-100 text-success-800 dark:bg-success-950/50 dark:text-success-200" },
};

function dueState(dueDate: string | null, status: ActivityStatus) {
  if (!dueDate || status === "completed") return null;
  const due = new Date(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dayAfterTomorrow = new Date(today);
  dayAfterTomorrow.setDate(today.getDate() + 2);
  if (due < today) return { label: "Prazo vencido", className: "text-primary bg-muted border-border dark:bg-card dark:text-brand-300 dark:border-border" };
  if (due <= dayAfterTomorrow) return { label: "Próximo prazo", className: "text-warn-800 bg-muted border-border dark:bg-card dark:text-warn-300 dark:border-border" };
  return null;
}

function formatDate(value: string | null) {
  return value ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(new Date(value)) : "Sem prazo";
}

export function StudentActivitiesBoard({ activities }: { activities: StudentActivityItem[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | ActivityStatus | "feedback" | "writing">("all");
  const filteredActivities = useMemo(() => {
    const term = query.trim().toLowerCase();
    return [...activities]
      .filter((activity) => {
        const matchesText = !term || `${activity.title} ${activity.description || ""}`.toLowerCase().includes(term);
        const matchesFilter = filter === "all" || (filter === "feedback" ? Boolean(activity.teacherFeedback) : filter === "writing" ? activity.skill === "writing" : activity.status === filter);
        return matchesText && matchesFilter;
      })
      .sort((left, right) => {
        const leftDate = left.dueDate ? new Date(left.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const rightDate = right.dueDate ? new Date(right.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        return left.status === "completed" && right.status !== "completed" ? 1 : left.status !== "completed" && right.status === "completed" ? -1 : leftDate - rightDate;
      });
  }, [activities, filter, query]);

  const pendingCount = activities.filter((activity) => activity.status !== "completed").length;
  const feedbackCount = activities.filter((activity) => Boolean(activity.teacherFeedback)).length;
  const dueSoonCount = activities.filter((activity) => dueState(activity.dueDate, activity.status)?.label === "Próximo prazo").length;

  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-3" aria-label="Resumo de atividades">
        <article className="metric-card"><Clock3 className="text-warn-600" size={21} /><p className="mt-3 text-2xl font-black text-foreground dark:text-foreground">{pendingCount}</p><p className="text-base font-semibold text-muted-foreground dark:text-muted-foreground">Pendências ativas</p></article>
        <article className="metric-card"><AlertCircle className="text-primary" size={21} /><p className="mt-3 text-2xl font-black text-foreground dark:text-foreground">{dueSoonCount}</p><p className="text-base font-semibold text-muted-foreground dark:text-muted-foreground">Próximos prazos</p></article>
        <article className="metric-card"><MessageSquare className="text-success-600" size={21} /><p className="mt-3 text-2xl font-black text-foreground dark:text-foreground">{feedbackCount}</p><p className="text-base font-semibold text-muted-foreground dark:text-muted-foreground">Feedbacks recebidos</p></article>
      </section>

      <section className="surface-card space-y-4 p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="muted-label">Organize seu ritmo</p><h2 className="mt-1 text-xl font-black text-foreground dark:text-foreground">Suas atividades</h2></div>
          <p className="text-base font-semibold text-muted-foreground dark:text-muted-foreground">{filteredActivities.length} de {activities.length} atividade(s) visível(is)</p>
        </div>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_13rem]">
          <label className="relative block"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground dark:text-muted-foreground" size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} className="field-control w-full pl-9 text-base" placeholder="Buscar atividade ou instrução" aria-label="Buscar atividades" /></label>
          <label className="relative block"><Filter className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground dark:text-muted-foreground" size={15} /><select aria-label="Filtrar atividades por status" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)} className="field-control w-full appearance-none pl-9 text-base"><option value="all">Todos os status</option><option value="pending">Pendentes</option><option value="in_progress">Em andamento</option><option value="completed">Concluídas</option><option value="feedback">Com feedback</option><option value="writing">Writing</option></select></label>
        </div>
      </section>

      {filteredActivities.length === 0 ? (
        <section className="empty-state p-8 text-center sm:p-12"><FileCheck2 className="mx-auto text-success-600" size={38} aria-hidden="true" /><h2 className="mt-4 text-xl font-black text-foreground dark:text-foreground">Nenhuma atividade encontrada</h2><p className="mx-auto mt-2 max-w-md text-base leading-6 text-muted-foreground dark:text-muted-foreground">{activities.length === 0 ? "Quando uma nova atividade for liberada nos seus cursos, ela aparecerá aqui com prazo e feedback." : "Ajuste a busca ou o filtro para ver outras atividades."}</p>{activities.length > 0 && <button type="button" onClick={() => { setQuery(""); setFilter("all"); }} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Limpar busca e filtro</button>}</section>
      ) : (
        <section className="space-y-4" aria-label="Fila de atividades">
          {filteredActivities.map((activity) => {
            const due = dueState(activity.dueDate, activity.status);
            const meta = statusMeta[activity.status];
            return <article key={activity.id} className="surface-card min-w-0 space-y-4 rounded-lg p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-base font-black uppercase tracking-wide ${meta.className}`}>{meta.label}</span>{activity.skill && <span className="rounded-full bg-primary/10 px-2.5 py-1 text-base font-black uppercase tracking-wide text-primary">{skillLabel[activity.skill] ?? activity.skill}</span>}{due && <span className={`rounded-full border px-2.5 py-1 text-base font-black uppercase tracking-wide ${due.className}`}>{due.label}</span>}</div><h3 className="mt-3 break-words text-lg font-black text-foreground dark:text-foreground">{activity.title}</h3>{activityDescriptionText(activity.description) && <WordLookup compact><p className="mt-2 max-w-3xl whitespace-pre-wrap break-words text-base leading-6 text-muted-foreground dark:text-muted-foreground">{activityDescriptionText(activity.description)}</p></WordLookup>}</div>
                <div className="shrink-0 text-left text-base sm:text-right"><p className="font-bold text-muted-foreground dark:text-muted-foreground">Prazo</p><p className="mt-1 font-semibold text-foreground dark:text-foreground">{formatDate(activity.dueDate)}</p></div>
              </div>
              <div className="grid gap-3 border-t border-border dark:border-border pt-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><div className="min-w-0">{activity.score !== null && <p className="text-base font-bold text-success-700 dark:text-success-300">Avaliação registrada: {activity.score}%</p>}{activity.teacherFeedback && (() => { const fb = parseStructuredFeedback(activity.teacherFeedback); return <div className="mt-2 rounded-2xl border border-success-200 bg-success-50/70 p-3 text-base text-success-950 dark:border-success-900/60 dark:bg-success-950/25 dark:text-success-100"><p className="text-base font-black uppercase tracking-wide text-success-700 dark:text-success-300">Feedback do professor</p>{fb.text && <p className="mt-1 whitespace-pre-wrap break-words leading-6">{fb.text}</p>}{fb.structure && <p className="mt-2 leading-6"><strong>Estrutura trabalhada:</strong> {fb.structure}</p>}{fb.reviewHref && <Link href={fb.reviewHref} className="mt-1 inline-flex min-h-11 items-center font-bold underline underline-offset-4">Revisar esta estrutura →</Link>}</div>; })()}{activity.submittedAt && <p className="mt-2 text-base text-muted-foreground dark:text-muted-foreground">Entrega registrada em {formatDate(activity.submittedAt)}.</p>}</div>{activity.courseId && <Link href={`/cursos/${activity.courseId}`} className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary/25 px-4 text-base font-bold text-primary transition hover:bg-primary/5 dark:border-primary/30 dark:text-brand-300 dark:hover:bg-primary/15">Abrir curso</Link>}</div>
            </article>;
          })}
        </section>
      )}
    </div>
  );
}

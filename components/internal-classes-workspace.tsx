"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, Search, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { LifecycleActions } from "@/components/lifecycle-actions";

type InternalClass = {
  id: number;
  offerName: string;
  academicTerm: string;
  institution: string | null;
  status: string;
  modality: string | null;
  classDays: string | null;
  classTime: string | null;
  workloadHours: number | null;
  durationType: string | null;
  durationValue: number | null;
  durationUnit: string | null;
  courseTitle: string;
  courseLevel: string;
  studentCount: number;
};

const periodLabels: Record<string, string> = { monthly: "Mensal", bimonthly: "Bimestral", quarterly: "Trimestral", semester: "Semestral", annual: "Anual" };

function formatDuration(item: Pick<InternalClass, "durationType" | "durationValue" | "durationUnit" | "workloadHours">) {
  if (item.durationType === "workload") return `${item.workloadHours ?? item.durationValue ?? 0} hora(s)`;
  const label = periodLabels[item.durationUnit ?? ""];
  return label ? `${item.durationValue && item.durationValue > 1 ? `${item.durationValue} × ` : ""}${label}` : "Duração não informada";
}

export function InternalClassesWorkspace({ classes, canCreate }: { classes: InternalClass[]; canCreate: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const counters = useMemo(() => ({
    published: classes.filter((item) => item.status === "published").length,
    draft: classes.filter((item) => item.status === "draft").length,
    archived: classes.filter((item) => item.status === "archived").length,
    students: classes.reduce((total, item) => total + item.studentCount, 0),
  }), [classes]);
  const hasFilter = query.trim().length > 0 || status !== "all";
  const filtered = useMemo(() => classes.filter((item) => {
    const haystack = `${item.offerName} ${item.courseTitle} ${item.academicTerm} ${item.institution ?? ""}`.toLowerCase();
    return haystack.includes(query.toLowerCase()) && (status === "all" || item.status === status);
  }), [classes, query, status]);

  return <section className="space-y-5">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Resumo das turmas internas">{[["Publicadas", counters.published], ["Rascunhos", counters.draft], ["Arquivadas", counters.archived], ["Alunos internos", counters.students]].map(([label, value]) => <div key={String(label)} className="rounded-2xl border border-border bg-white p-4 shadow-sm dark:border-border dark:bg-card"><p className="text-base font-bold text-muted-foreground dark:text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-black text-foreground dark:text-foreground">{value}</p></div>)}</div>
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 shadow-sm dark:border-border dark:bg-card sm:flex-row sm:items-center sm:justify-between">
      <div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground dark:text-muted-foreground" size={17} aria-hidden="true" /><label htmlFor="internal-class-search" className="sr-only">Pesquisar turma interna</label><input id="internal-class-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar turma, curso ou período" className="min-h-11 w-full rounded-xl border border-border bg-muted/60 dark:border-border dark:bg-background py-2.5 pl-10 pr-3 text-base text-foreground dark:text-foreground outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" /></div>
      <div className="flex flex-wrap items-center gap-2"><select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filtrar por status" className="min-h-11 rounded-xl border border-border bg-muted/60 dark:border-border dark:bg-background px-3 py-2.5 text-base text-foreground dark:text-foreground outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"><option value="all">Todos os status</option><option value="published">Publicadas</option><option value="draft">Rascunhos</option><option value="archived">Arquivadas</option></select>{canCreate && <Link href="/professor/turmas-internas?new=internal-class" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-3.5 py-2.5 text-base font-bold text-white transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">Nova turma</Link>}</div>
    </div>
    {filtered.length === 0 ? <div className="rounded-2xl border border-dashed border-border bg-white px-4 py-8 text-center dark:border-border dark:bg-card sm:p-12"><BookOpen className="mx-auto text-brand-500" size={28} aria-hidden="true" /><h2 className="mt-3 font-bold text-foreground dark:text-foreground">{hasFilter ? "Nenhuma turma encontrada para estes filtros" : "Nenhuma turma interna cadastrada"}</h2><p className="mx-auto mt-2 max-w-md text-base leading-6 text-muted-foreground dark:text-muted-foreground">{hasFilter ? "Limpe a pesquisa ou troque o status para ver as outras turmas." : "Esta área mostra somente turmas criadas para funcionar dentro da plataforma. Turmas externas aparecem na Área externa."}</p>{hasFilter ? <button type="button" onClick={() => { setQuery(""); setStatus("all"); }} className="mt-4 inline-flex min-h-11 items-center rounded-full border border-border px-4 py-2 text-base font-bold text-foreground hover:bg-muted dark:text-foreground">Limpar filtros</button> : canCreate && <p className="mt-4 text-base font-semibold text-primary">Crie a primeira turma interna usando um curso disponível na plataforma.</p>}</div> : <div className="grid gap-4 lg:grid-cols-2">{filtered.map((item) => <article key={item.id} className="group rounded-2xl border border-border bg-white p-5 shadow-sm dark:border-border dark:bg-card transition hover:border-primary/25 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><span className="break-words text-base font-black uppercase tracking-wider text-primary">{item.courseLevel} · {item.academicTerm}</span><h2 className="mt-1 break-words text-lg font-black text-foreground dark:text-foreground">{item.offerName}</h2><p className="mt-1 break-words text-base text-muted-foreground dark:text-muted-foreground">{item.courseTitle}{item.institution ? ` · ${item.institution}` : ""}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-base font-bold ${item.status === "published" ? "border border-border bg-muted text-success-700 dark:border-border dark:bg-card dark:text-success-300" : "border border-border bg-muted text-warn-700 dark:border-border dark:bg-card dark:text-warn-300"}`}>{item.status === "published" ? "Publicada" : item.status === "archived" ? "Arquivada" : "Rascunho"}</span></div><div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-base font-semibold text-muted-foreground dark:text-muted-foreground"><span className="inline-flex items-center gap-1.5"><Users size={14} aria-hidden="true" /> {item.studentCount} aluno(s) interno(s)</span><span className="inline-flex items-center gap-1.5"><CalendarDays size={14} aria-hidden="true" /> {item.classDays || "Agenda a definir"}{item.classTime ? ` · ${item.classTime}` : ""}</span><span className="inline-flex items-center gap-1.5"><BookOpen size={14} aria-hidden="true" /> {formatDuration(item)}</span><span className="inline-flex items-center gap-1.5"><CheckCircle2 size={14} aria-hidden="true" /> {item.modality || "Modalidade a definir"}</span></div><div className="mt-5 flex flex-wrap items-center justify-end gap-2">{item.status === "archived" ? <LifecycleActions entity="offer" id={item.id} label="Turma" archived onChanged={() => router.refresh()} /> : <Link href={`/professor/turmas-internas/${item.id}`} className="inline-flex min-h-11 items-center gap-1 text-base font-bold text-primary">Gerenciar turma <ArrowRight size={15} aria-hidden="true" /></Link>}</div></article>)}</div>}
  </section>;
}

export type { InternalClass };

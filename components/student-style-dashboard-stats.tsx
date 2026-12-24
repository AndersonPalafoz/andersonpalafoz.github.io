"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckSquare, Award, Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface StatsProps {
  coursesCount: number;
  studentsCount: number;
  materialsCount: number;
  enrollmentsCount: number;
  isLoading?: boolean;
  contextLabel?: string;
  contextDescription?: string;
  /** Destino de cada número (fila correspondente); sem destino, sem link. */
  links?: Partial<Record<"coursesCount" | "studentsCount" | "materialsCount" | "enrollmentsCount", string>>;
}

const metricDefinitions = [
  { key: "coursesCount", label: "Cursos publicados", icon: BookOpen, tone: "bg-primary/5 text-primary dark:bg-primary/15 dark:text-brand-300", accent: "border-t-brand-500" },
  { key: "studentsCount", label: "Alunos cadastrados", icon: Users, tone: "bg-brand-50 text-brand-700 dark:bg-stone-900/40 dark:text-brand-200", accent: "border-t-brand-500" },
  { key: "materialsCount", label: "Materiais didáticos", icon: CheckSquare, tone: "bg-warn-50 text-warn-700 dark:bg-warn-950/40 dark:text-warn-300", accent: "border-t-warn-500" },
  { key: "enrollmentsCount", label: "Matrículas ativas", icon: Award, tone: "bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300", accent: "border-t-success-500" },
] as const;

export function StudentStyleDashboardStats({ coursesCount, studentsCount, materialsCount, enrollmentsCount, isLoading = false, contextLabel = "Visão geral", contextDescription = "Indicadores essenciais da sua operação acadêmica.", links }: StatsProps) {
  const values = { coursesCount, studentsCount, materialsCount, enrollmentsCount };
  if (isLoading) return <section aria-label={`${contextLabel} em carregamento`} className="space-y-4"><div className="space-y-1"><span className="muted-label">{contextLabel}</span><Skeleton className="h-7 w-48 rounded-lg" /></div><div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{metricDefinitions.map(({ key }) => <div key={key} className="surface-card min-w-0 rounded-lg border border-border/80 border-t-4 border-t-muted p-4 shadow-xs sm:p-5"><div className="flex items-start justify-between gap-3"><Skeleton className="h-10 w-10 rounded-lg" /><Skeleton className="h-8 w-14 rounded-lg" /></div><Skeleton className="mt-4 h-4 w-28 rounded-md" /><Skeleton className="mt-2 h-3 w-20 rounded-md" /></div>)}</div></section>;
  return <section aria-label={contextLabel} className="space-y-4"><div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-4"><div><span className="muted-label">{contextLabel}</span><h2 className="mt-1 text-xl font-black tracking-tight text-foreground sm:text-2xl">Resumo operacional</h2></div><p className="max-w-xl text-base leading-6 text-muted-foreground sm:text-right">{contextDescription}</p></div><div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{metricDefinitions.map(({ key, label, icon: Icon, tone, accent }) => <article key={key} className={`surface-card interactive-card min-w-0 rounded-lg border border-border/80 border-t-4 ${accent} bg-card p-4 shadow-xs transition hover:shadow-md sm:p-5`}><div className="flex items-start justify-between gap-2 sm:gap-4"><div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg sm:h-12 sm:w-12 ${tone}`}><Icon size={20} aria-hidden="true" /></div><span className="truncate text-2xl font-black tracking-tight text-foreground sm:text-3xl">{values[key]}</span></div><div className="mt-4 min-w-0"><p className="text-base font-bold text-foreground">{label}</p>{links?.[key] ? <Link href={links[key]} className="mt-1 inline-flex min-h-11 items-center gap-1 text-base font-black text-primary hover:underline dark:text-brand-300">Abrir fila <ArrowRight size={16} aria-hidden="true" /></Link> : null}</div></article>)}</div></section>;
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, BookOpen, Plus, Users, Settings2 } from "lucide-react";

const items = [
  { href: "/professor/turmas-externas", label: "Turmas", description: "Consultar e administrar turmas", icon: Settings2 },
  { href: "/professor/turmas-externas/criar", label: "Nova turma", description: "Cadastrar uma turma externa", icon: Plus },
  { href: "/professor/turmas-externas/alunos", label: "Alunos", description: "Cadastrar e acompanhar alunos", icon: Users },
];

export function ExternalClassesSectionNav() { const pathname = usePathname(); return <nav aria-label="Seções de turmas externas" className="grid gap-2 sm:grid-cols-3">{items.map(({ href, label, description, icon: Icon }) => <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className="group rounded-2xl border border-border bg-white dark:border-border dark:bg-card px-4 py-3 transition hover:border-primary/25 hover:bg-muted/60 hover:shadow-sm dark:hover:bg-stone-800"><span className="flex items-center gap-2 text-sm font-black text-foreground dark:text-foreground"><Icon size={16} className="text-primary" aria-hidden="true" />{label}</span><span className="mt-1 block text-xs text-muted-foreground dark:text-muted-foreground">{description}</span></Link>)}</nav>;
}

export function ExternalClassesPageHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <header className="rounded-2xl border border-border bg-white dark:border-border dark:bg-card p-5 shadow-sm sm:p-7"><Link href="/professor/turmas-externas" className="mb-4 inline-flex min-h-11 items-center gap-2 text-base font-bold text-primary hover:underline"><ArrowLeft size={16} aria-hidden="true" /> Área externa</Link><div className="flex items-start gap-3"><div className="shrink-0 rounded-xl border border-border bg-muted p-2.5 text-primary dark:border-border dark:bg-card"><BookOpen size={22} aria-hidden="true" /></div><div className="min-w-0"><p className="text-[11px] font-black uppercase tracking-[0.16em] text-primary">{eyebrow}</p><h1 className="mt-1 break-words text-2xl font-black tracking-tight text-foreground dark:text-foreground sm:text-3xl">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground dark:text-muted-foreground">{description}</p></div></div></header>;
}

import Link from "next/link";
import { ArrowLeft, BookOpen, Plus, Users, Settings2 } from "lucide-react";

const items = [
  { href: "/professor/turmas-externas/gerenciar", label: "Turmas", description: "Consultar e administrar turmas", icon: Settings2 },
  { href: "/professor/turmas-externas/criar", label: "Nova turma", description: "Cadastrar uma turma externa", icon: Plus },
  { href: "/professor/turmas-externas/alunos", label: "Alunos", description: "Cadastrar e acompanhar alunos", icon: Users },
];

export function ExternalClassesSectionNav() {
  return <nav aria-label="Seções de turmas externas" className="grid gap-2 sm:grid-cols-3">{items.map(({ href, label, description, icon: Icon }) => <Link key={href} href={href} className="group rounded-2xl border border-border bg-white dark:border-border dark:bg-card px-4 py-3 transition hover:border-primary/25 hover:bg-muted/60 hover:shadow-sm dark:hover:bg-stone-800"><span className="flex items-center gap-2 text-sm font-black text-foreground dark:text-foreground"><Icon size={16} className="text-primary" aria-hidden="true" />{label}</span><span className="mt-1 block text-xs text-muted-foreground dark:text-muted-foreground">{description}</span></Link>)}</nav>;
}

export function ExternalClassesPageHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <header className="rounded-2xl border border-border bg-white dark:border-border dark:bg-card p-5 shadow-sm sm:p-7"><Link href="/professor/turmas-externas" className="mb-4 inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"><ArrowLeft size={16} aria-hidden="true" /> Área externa</Link><div className="flex items-start gap-3"><div className="rounded-xl border border-border bg-muted p-2.5 text-primary dark:border-border dark:bg-card"><BookOpen size={22} aria-hidden="true" /></div><div><p className="text-[11px] font-black uppercase tracking-[0.16em] text-primary">{eyebrow}</p><h1 className="mt-1 text-2xl font-black tracking-tight text-foreground dark:text-foreground sm:text-3xl">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground dark:text-muted-foreground">{description}</p></div></div></header>;
}

export function ExternalClassesEmptyState({ title, description, href, label }: { title: string; description: string; href: string; label: string }) {
  return <section className="rounded-2xl border border-dashed border-border bg-white dark:border-border dark:bg-card p-8 text-center"><h2 className="text-lg font-black text-foreground dark:text-foreground">{title}</h2><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground dark:text-muted-foreground">{description}</p><Link href={href} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary/90">{label}</Link></section>;
}

export function ExternalClassesBackLink() { return <Link href="/professor/turmas-externas" className="text-sm font-semibold text-muted-foreground dark:text-muted-foreground hover:text-primary">Voltar para turmas externas</Link>; }

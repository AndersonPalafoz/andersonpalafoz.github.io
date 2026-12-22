"use client";

import Link from "next/link";
import { ArrowRight, BadgePercent, BookOpenCheck, CalendarDays, CheckSquare, ClipboardCheck, FileSignature, Globe2, Mic2, Shield, ShieldCheck, Users } from "lucide-react";

const teachingOperations = [
  { label: "Turmas externas", detail: "Calendário, alunos, frequência, notas e exportações.", href: "/professor/turmas-externas", icon: CalendarDays, tone: "emerald" },
  { label: "Tarefas e prazos", detail: "Criar, editar, duplicar, corrigir e acompanhar atividades.", href: "/professor/tarefas", icon: ClipboardCheck, tone: "indigo" },
  { label: "Aulas e speaking", detail: "Progresso de aulas, gravações, rubricas e feedback.", href: "/professor/progresso-aulas", icon: Mic2, tone: "cyan" },
  { label: "Alunos e certificados", detail: "Aprovação, histórico acadêmico, emissão e assinaturas.", href: "/professor/alunos", icon: Users, tone: "orange" },
];

const globalOperations = [
  { label: "Escopo global", detail: "Visualiza e opera registros de todos os professores, turmas e cursos.", href: "/admin/relatorios-academicos", icon: Globe2 },
  { label: "Permissões e acessos", detail: "Quem pode ver, editar e aprovar o quê.", href: "/admin/usuarios", icon: ShieldCheck },
  { label: "Conteúdo acadêmico", detail: "Edita cursos, módulos, materiais, avaliações e modelos reutilizáveis.", href: "/admin/cursos", icon: BookOpenCheck },
  { label: "Certificação oficial", detail: "Revisa pendências, modelos, assinaturas e validações públicas.", href: "/admin/certificados", icon: FileSignature },
];

const superadminOperations = [
  { label: "Stripe e cupons", detail: "Administra descontos, campanhas e dados financeiros sensíveis.", href: "/admin/cupons", icon: BadgePercent },
  { label: "Auditoria", detail: "Consulta eventos persistidos para rastrear acessos e mudanças críticas.", href: "/admin/auditoria", icon: ShieldCheck },
  { label: "Atividades", detail: "Histórico de aprovações, papéis e exclusões de contas.", href: "/admin/atividades", icon: CheckSquare },
  { label: "Matrículas", detail: "Vincula e desvincula alunos dos cursos internos.", href: "/admin/matriculas", icon: ClipboardCheck },
  { label: "Liberação de acesso", detail: "Libera curso ou material pago como cortesia, com justificativa.", href: "/admin/liberacao-acesso", icon: Shield },
];

function CapabilityCard({ item, global = false, superadmin = false }: { item: (typeof teachingOperations)[number] | (typeof globalOperations)[number] | (typeof superadminOperations)[number]; global?: boolean; superadmin?: boolean }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} className="group flex min-w-0 items-start gap-3 rounded-lg border border-border/70 bg-background/80 p-4 transition hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${superadmin ? "bg-brand-50 text-brand-700 dark:bg-stone-900/50 dark:text-brand-100" : global ? "bg-primary/5 text-primary dark:bg-brand-950/30 dark:text-brand-300" : "bg-muted text-foreground"}`}><Icon size={18} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-base font-black text-foreground"><span className="truncate">{item.label}</span>{superadmin ? <span className="shrink-0 rounded-lg bg-brand-50 px-2 py-0.5 text-base font-black uppercase tracking-wide text-brand-700 dark:bg-stone-900/50 dark:text-brand-100">Superadmin</span> : global && <span className="shrink-0 rounded-lg bg-primary/10 px-2 py-0.5 text-base font-black uppercase tracking-wide text-primary dark:bg-brand-950/50 dark:text-brand-300">Admin</span>}</span>
        <span className="mt-1 block text-base leading-relaxed text-muted-foreground">{item.detail}</span>
        <span className="mt-2 inline-flex items-center gap-1 text-base font-black text-primary dark:text-brand-300">Abrir operação <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" /></span>
      </span>
    </Link>
  );
}

function CapabilityColumns({ isSuperadmin }: { isSuperadmin: boolean }) {
  return <div className={`grid gap-6 ${isSuperadmin ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
    <div>
      <h3 className="mb-3 text-base font-black text-foreground">Capacidades herdadas do professor</h3>
      <div className="grid gap-3">{teachingOperations.map((item) => <CapabilityCard key={item.href} item={item} />)}</div>
    </div>
    <div>
      <h3 className="mb-3 text-base font-black text-foreground">Poderes adicionais do administrador</h3>
      <div className="grid gap-3">{globalOperations.map((item) => <CapabilityCard key={item.href} item={item} global />)}</div>
    </div>
    {isSuperadmin && <div>
      <h3 className="mb-3 text-base font-black text-foreground">Controles exclusivos de superadmin</h3>
      <div className="grid gap-3">{superadminOperations.map((item) => <CapabilityCard key={item.href} item={item} superadmin />)}</div>
    </div>}
  </div>;
}

export function AdminCapabilityMap({ isSuperadmin = false }: { isSuperadmin?: boolean }) {
  return (
    <section className="surface-card overflow-hidden rounded-lg border border-border/70 shadow-[0_16px_45px_rgba(15,23,42,0.06)]" aria-labelledby="admin-capability-map-title">
      <div className="border-b border-border/70 bg-muted/60 p-5 dark:bg-stone-900/30 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="section-kicker">Matriz operacional</p>
            <h2 id="admin-capability-map-title" className="mt-1 text-xl font-black text-foreground">{isSuperadmin ? "Hierarquia de operações da plataforma" : "O que cada papel pode fazer"}</h2>
            <p className="mt-1 max-w-3xl text-base leading-relaxed text-muted-foreground">{isSuperadmin ? "Superadministração reúne as capacidades de administrador e professor, com ferramentas adicionais de finanças e auditoria." : "O administrador pode executar as operações do professor, mas trabalha com visão transversal, controle de todos os registros e ações administrativas adicionais."}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-base font-black uppercase tracking-wide text-primary dark:border-brand-900/50 dark:bg-brand-950/30 dark:text-brand-300"><ShieldCheck size={14} /> Escopo global</span>
        </div>
      </div>
      <details className="group border-t border-border/70 md:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-base font-black text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"><span>Explorar mapa completo de operações</span><span className="text-base font-bold text-primary transition group-open:rotate-45 dark:text-brand-300">+</span></summary>
        <div className="border-t border-border/70 p-4"><CapabilityColumns isSuperadmin={isSuperadmin} /></div>
      </details>
      <div className="hidden p-5 sm:p-6 md:block"><CapabilityColumns isSuperadmin={isSuperadmin} /></div>
    </section>
  );
}

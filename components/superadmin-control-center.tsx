"use client";

import Link from "next/link";
import { ArrowRight, BadgePercent, CheckSquare, ClipboardCheck, FileText, Library, Shield, ShieldCheck } from "lucide-react";

const superadminTools = [
  { href: "/admin/cupons", label: "Stripe e cupons", detail: "Descontos, campanhas e controles financeiros.", icon: BadgePercent },
  { href: "/admin/auditoria", label: "Auditoria de acessos", detail: "Rastreabilidade de eventos e mudanças críticas.", icon: FileText },
  { href: "/admin/atividades", label: "Atividades", detail: "Histórico de aprovações, papéis e exclusões de contas.", icon: CheckSquare },
  { href: "/admin/matriculas", label: "Matrículas", detail: "Vínculo de alunos aos cursos internos.", icon: ClipboardCheck },
  { href: "/admin/liberacao-acesso", label: "Liberação de acesso", detail: "Cortesia em curso ou material pago, com justificativa.", icon: Shield },
  { href: "/admin/gramatica-a2", label: "Gramática A2 (mídia)", detail: "Enviar o ZIP dos 60 arquivos, conferir 60/60 e aplicar no curso.", icon: Library },
];

export function SuperadminControlCenter() {
  return (
    <section className="overflow-hidden rounded-lg border border-brand-100/80 bg-brand-50 shadow-[0_16px_45px_rgba(214,40,40,0.06)] dark:border-stone-800/60 dark:bg-stone-900/20" aria-labelledby="superadmin-control-center-title">
      <div className="flex flex-col gap-4 border-b border-brand-100/70 p-5 dark:border-stone-800/40 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-lg shadow-brand-600/20"><ShieldCheck size={21} /></span>
          <div className="min-w-0">
            <p className="text-base font-black uppercase tracking-[0.18em] text-brand-700 dark:text-brand-200">Camada exclusiva</p>
            <h2 id="superadmin-control-center-title" className="mt-1 text-xl font-black text-foreground">Meu centro de controle</h2>
            <p className="mt-1 max-w-2xl text-base leading-relaxed text-muted-foreground">Ferramentas de finanças, rastreabilidade, matrículas e liberação de acesso. Essas ações não são disponibilizadas a administradores ou professores.</p>
          </div>
        </div>
        <span className="inline-flex shrink-0 rounded-lg border border-brand-100 bg-card/80 px-3 py-2 text-base font-black uppercase tracking-wide text-stone-800 dark:border-stone-800/60 dark:bg-stone-900/40 dark:text-brand-100">Superadmin</span>
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
        {superadminTools.map(tool => {
          const Icon = tool.icon;
          return <Link key={tool.href} href={tool.href} className="group min-w-0 rounded-lg border border-brand-100/70 bg-card/70 p-4 transition hover:border-brand-400 hover:shadow-md dark:border-stone-800/50 dark:bg-background/20">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-stone-900/60 dark:text-brand-100"><Icon size={17} /></span>
            <p className="mt-3 text-lg font-black text-foreground">{tool.label}</p>
            <p className="mt-1 text-base leading-relaxed text-muted-foreground">{tool.detail}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-base font-black text-brand-700 dark:text-brand-200">Abrir controle <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" /></span>
          </Link>;
        })}
      </div>
    </section>
  );
}

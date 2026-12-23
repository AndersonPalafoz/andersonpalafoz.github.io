import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { TeacherPendencia } from "@/lib/teacher-pendencias";
import { totalPendencias } from "@/lib/teacher-pendencias";
import type { CourseContext } from "@/lib/course-contexts";

export interface ProfessorContextGroup {
  context: CourseContext;
  offers: Array<{
    id: number;
    offerName: string;
    institution: string | null;
    academicTerm: string;
    classDays: string | null;
    classTime: string | null;
    status: string;
  }>;
}

/** "Hoje/pendências": só o que exige ação, com link para resolver. */
export function ProfessorPendenciasHoje({ pendencias }: { pendencias: TeacherPendencia[] }) {
  const total = totalPendencias(pendencias);
  return (
    <section aria-label="Pendências de hoje" className="surface-card space-y-4 p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold text-foreground">Hoje / pendências</h2>
        <span className="rounded-full bg-primary/5 px-3 py-1 text-base font-bold text-primary">
          {total === 0 ? "Nada pendente" : `${total} ${total === 1 ? "item" : "itens"}`}
        </span>
      </div>
      {total === 0 ? (
        <p className="flex items-center gap-2 text-base text-muted-foreground">
          <CheckCircle2 size={18} aria-hidden="true" /> Nenhuma solicitação, correção ou certificado aguardando você.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {pendencias.map((pendencia) => (
            <li key={pendencia.id}>
              <Link
                href={pendencia.href}
                className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-background p-4 transition hover:border-primary/40"
              >
                <span className="min-w-0">
                  <span className="block break-words text-base font-bold text-foreground">{pendencia.label}</span>
                  <span className="block break-words text-base text-muted-foreground">{pendencia.hint}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-base font-black text-primary">
                  {pendencia.count} <ArrowRight size={16} aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Turmas/ofertas agrupadas por contexto: próprios e institucionais. */
export function ProfessorCourseContexts({ groups }: { groups: ProfessorContextGroup[] }) {
  if (groups.length === 0) return null;
  return (
    <section aria-label="Turmas por tipo de curso" className="surface-card space-y-5 p-6 sm:p-8">
      <h2 className="text-xl font-bold text-foreground">Turmas por tipo de curso</h2>
      {groups.map(({ context, offers }) => (
        <div key={context.id} className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-base font-black text-foreground">{context.label}</h3>
            <span className="text-base text-muted-foreground">
              {context.scheduleLabel}
              {context.priceLabel ? ` · ${context.priceLabel}` : ""}
              {context.enrollmentOpen ? "" : " · matrícula gerenciada fora da vitrine"}
            </span>
          </div>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {offers.map((offer) => (
              <li key={offer.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <span className="min-w-0 break-words text-base text-foreground">
                  {offer.offerName}
                  {offer.institution ? ` — ${offer.institution}` : ""} · {offer.academicTerm}
                  {offer.classDays || offer.classTime ? ` · ${[offer.classDays, offer.classTime].filter(Boolean).join(" ")}` : ""}
                </span>
                <Link
                  href={`/professor/alunos?offerId=${offer.id}`}
                  className="inline-flex min-h-11 items-center gap-1 text-base font-bold text-primary hover:underline"
                >
                  Alunos da turma <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

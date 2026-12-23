import Link from "next/link";
import { ArrowRight } from "lucide-react";

const offers = [
  { title: "Individual online", detail: "Aula ao vivo, no seu ritmo, com material digital incluído." },
  { title: "Individual presencial", detail: "Na residência do aluno, em Salvador. Área e deslocamento confirmados antes de fechar." },
  { title: "Turma online", detail: "Turma só online, de 4 a 8 alunos, com 2 aulas por semana. Dias e horário confirmados antes da matrícula." },
];

export function HomepageOfferStrip() {
  return (
    <section aria-labelledby="homepage-offer-title" className="border-b border-border bg-muted/60 dark:bg-background">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="section-kicker mb-2">Formatos de aula</p>
            <h2 id="homepage-offer-title" className="text-2xl font-black tracking-tight text-[#0B1F3A] dark:text-[#F3F4F6] sm:text-3xl">Formatos para estudar comigo</h2>
            <p className="mt-2 max-w-2xl text-base leading-7 text-muted-foreground">Aula padrão de 1 hora, com material digital incluído. Nos meus cursos próprios, não atendo terças e sábados — os demais dias e horários a gente combina. Os valores ficam na página de planos; aqui você compara só o formato.</p>
          </div>
          <Link href="/planos" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-2 text-base font-black text-primary hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:text-brand-200">Ver planos <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        <ul className="mt-7 divide-y divide-border border-y border-border">
          {offers.map((offer) => (
            <li key={offer.title} className="flex flex-col gap-1 py-5 sm:flex-row sm:items-baseline sm:gap-6">
              <p className="w-56 shrink-0 text-base font-black text-[#0B1F3A] dark:text-[#F3F4F6]">{offer.title}</p>
              <p className="min-w-0 flex-1 text-base leading-7 text-muted-foreground">{offer.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

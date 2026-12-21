import Link from "next/link";
import { ArrowRight } from "lucide-react";

const offers = [
  { title: "Individual online", price: "R$ 75/hora", detail: "Pacotes de 4 aulas por R$ 280 e de 8 por R$ 540." },
  { title: "Individual presencial", price: "R$ 100/hora", detail: "Na residência do aluno, em Salvador. Área e deslocamento confirmados antes de fechar." },
  { title: "Turma online", price: "R$ 450/mês", detail: "Turma só online, de 4 a 8 alunos, com 2 aulas por semana. Dias e horário confirmados antes da matrícula." },
];

export function HomepageOfferStrip() {
  return (
    <section aria-labelledby="homepage-offer-title" className="border-b border-border bg-muted/60 dark:bg-background">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="section-kicker mb-2">Planos e preços</p>
            <h2 id="homepage-offer-title" className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">Formatos para estudar comigo</h2>
            <p className="mt-2 max-w-2xl text-base leading-7 text-muted-foreground">Aula padrão de 1 hora, com material digital incluído.</p>
          </div>
          <Link href="/planos" className="inline-flex min-h-11 shrink-0 items-center gap-2 text-base font-black text-primary hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200">Ver todos os preços <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        <ul className="mt-7 divide-y divide-border border-y border-border">
          {offers.map((offer) => (
            <li key={offer.title} className="flex flex-col gap-1 py-5 sm:flex-row sm:items-baseline sm:gap-6">
              <p className="w-56 shrink-0 text-base font-black text-foreground">{offer.title}</p>
              <p className="min-w-0 flex-1 text-base leading-7 text-muted-foreground">{offer.detail}</p>
              <p className="shrink-0 text-2xl font-black text-primary dark:text-brand-300">{offer.price}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

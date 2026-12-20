import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

const offers = [
  { title: "Individual online", price: "R$ 75/hora", detail: "Pacotes de 4 aulas por R$ 280 e de 8 por R$ 540." },
  { title: "Individual presencial", price: "R$ 100/hora", detail: "Na residência do aluno, em Salvador. Área e deslocamento confirmados antes de fechar." },
  { title: "Turma online", price: "R$ 450/mês", detail: "Turma só online, de 4 a 8 alunos, com 2 aulas por semana. Dias e horário confirmados antes da matrícula." },
];

export function HomepageOfferStrip() {
  return (
    <section aria-labelledby="homepage-offer-title" className="border-b border-border bg-muted/60 dark:bg-background">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="section-kicker mb-2">Planos e preços</p>
            <h2 id="homepage-offer-title" className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">Formatos para estudar comigo</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Aula padrão de 1 hora, material digital incluído e aula experimental gratuita online de cerca de 30 minutos.</p>
          </div>
          <Link href="/planos" className="inline-flex min-h-11 shrink-0 items-center gap-2 text-sm font-black text-primary hover:text-brand-800 dark:text-brand-300">Ver todos os preços <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        <ul className="mt-7 grid gap-4 md:grid-cols-3">
          {offers.map((offer) => (
            <li key={offer.title} className="surface-card p-5">
              <p className="flex items-center gap-2 text-sm font-black text-foreground"><Check size={16} className="text-primary" aria-hidden="true" />{offer.title}</p>
              <p className="mt-3 text-2xl font-black text-primary">{offer.price}</p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{offer.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

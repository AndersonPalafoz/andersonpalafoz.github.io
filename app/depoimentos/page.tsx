import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MessageSquareQuote } from "lucide-react";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "Depoimentos | Anderson Palafoz",
  description: "Relatos de alunos de Anderson Palafoz sobre estudar inglês — página em construção, ainda sem depoimentos publicados.",
  robots: { index: false, follow: true },
};

export default function DepoimentosPage() {
  return (
    <main className="min-h-screen bg-muted/60 dark:bg-background">
      <section className="public-hero relative border-b border-border/80 py-20 sm:py-28">
        <div className="page-container relative">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-white px-4 py-2 text-xs font-black text-muted-foreground transition hover:-translate-x-0.5 hover:border-primary/25 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:border-border dark:bg-card dark:text-muted-foreground dark:hover:border-primary/50 dark:hover:text-primary"
          >
            <ArrowLeft size={15} /> Voltar para o início
          </Link>
          <PageHeader
            title="O que os alunos dizem."
            lede="Esta página vai reunir relatos de alunos. Por enquanto, ela está em construção — nenhum depoimento foi publicado aqui ainda."
            className="mt-10 max-w-5xl"
          />
        </div>
      </section>

      <section className="border-b border-border bg-card px-4 py-16 dark:border-border dark:bg-background sm:px-6 lg:px-16"><div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start"><div><div className="mt-6 flex flex-wrap gap-3"><Link href="/cursos" className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 py-3 text-sm font-black text-white transition hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Conhecer cursos</Link><Link href="/contato" className="inline-flex min-h-11 items-center rounded-full border border-border px-5 py-3 text-sm font-black text-muted-foreground transition hover:border-primary/25 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:border-border dark:text-muted-foreground">Falar comigo</Link></div></div><div className="surface-card p-8 text-center sm:p-10">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary dark:text-brand-400">
              <MessageSquareQuote size={24} aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-2xl font-black text-foreground dark:text-foreground">Conta pra mim como foi estudar comigo</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted-foreground dark:text-muted-foreground">
              Ainda não há depoimentos publicados aqui. Se você já estudou comigo e quiser compartilhar sua experiência, me manda uma mensagem — com a sua autorização, o relato aparece nesta página.
            </p>
            <Link href="/contato" className="btn-primary mt-6 inline-flex min-h-12 items-center justify-center gap-2">
              Enviar meu relato
            </Link>
          </div></div></section>
    </main>
  );
}

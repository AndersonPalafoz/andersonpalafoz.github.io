import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MessageSquareQuote } from "lucide-react";

export const metadata: Metadata = {
  title: "Depoimentos | Anderson Palafoz",
  description: "Relatos de alunos de Anderson Palafoz sobre estudar inglês — ainda sem depoimentos publicados.",
  robots: { index: false, follow: true },
};

// Sem depoimento real aprovado, a página é curta e honesta: nada de hero
// alto nem cartão vazio fingindo conteúdo.
export default function DepoimentosPage() {
  return (
    <div className="min-h-screen bg-muted/60 dark:bg-background">
      <section className="page-container py-10 sm:py-14">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-base font-bold text-muted-foreground transition hover:border-primary/40 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ArrowLeft size={17} aria-hidden="true" /> Início
        </Link>

        <div className="surface-card mx-auto mt-8 max-w-2xl p-6 text-center sm:p-10">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
            <MessageSquareQuote size={24} aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-3xl font-black text-foreground sm:text-4xl">Depoimentos</h1>
          <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-muted-foreground">
            Ainda não há depoimentos publicados aqui. Já estudou comigo? Me manda seu relato — com sua autorização, ele aparece nesta página.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/contato" className="btn-primary inline-flex min-h-12 items-center justify-center px-6 text-base">
              Enviar meu relato
            </Link>
            <Link href="/cursos" className="btn-secondary inline-flex min-h-12 items-center justify-center px-6 text-base">
              Conhecer cursos
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

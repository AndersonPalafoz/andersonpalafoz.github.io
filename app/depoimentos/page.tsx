import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ExternalLink, MessageSquareQuote } from "lucide-react";

export const metadata: Metadata = {
  title: "Depoimentos | Anderson Palafoz",
  description: "Veja as experiências de alunos que estudam inglês com Anderson Palafoz.",
};

export default function DepoimentosPage() {
  const googleProfileUrl =
    "https://www.google.com/search?q=Anderson+Palafoz+Google+Maps";

  return (
    <main className="min-h-screen bg-muted/60 dark:bg-background">
      <section className="public-hero relative border-b border-border/80 py-20 sm:py-28">
        <div className="pointer-events-none absolute -right-32 -top-32 h-80 w-80 rounded-full bg-primary/10 blur-3xl dark:bg-muted/60" />
        <div className="page-container relative">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-white px-4 py-2 text-xs font-black text-muted-foreground transition hover:-translate-x-0.5 hover:border-primary/25 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:border-border dark:bg-card dark:text-muted-foreground dark:hover:border-primary/50 dark:hover:text-red-300"
          >
            <ArrowLeft size={15} /> Voltar para o início
          </Link>
          <div className="mt-10 grid max-w-5xl gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-primary dark:border-border dark:bg-card dark:text-red-300"><MessageSquareQuote size={15} aria-hidden="true" /> Prova social</span>
              <h1 className="mt-5 text-4xl font-black tracking-tight text-foreground sm:text-6xl dark:text-foreground">
                Aprendizado que deixa marcas positivas.
              </h1>
              <p className="mt-6 text-base leading-8 text-muted-foreground dark:text-muted-foreground">
                Conheça relatos publicados por alunos e compartilhe também a sua experiência de estudar inglês com uma metodologia clara, prática e acolhedora.
              </p>
            </div>
            <a
              href={googleProfileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-black text-white shadow-lg shadow-primary/20 transition hover:-translate-y-0.5 hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Avaliar no Google <ExternalLink size={16} />
            </a>
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-card px-4 py-16 dark:border-border dark:bg-background sm:px-6 lg:px-16"><div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start"><div><p className="text-xs font-black uppercase tracking-[0.16em] text-primary">O que vem depois</p><h2 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground">Quer construir sua própria evolução?</h2><p className="mt-4 leading-7 text-muted-foreground dark:text-muted-foreground">Conheça as aulas ou fale comigo para entender qual formato combina com seu objetivo.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/aulas" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 py-3 text-sm font-black text-white transition hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Conhecer aulas</Link><Link href="/contato" className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 py-3 text-sm font-black text-muted-foreground transition hover:border-primary/25 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:border-border dark:text-muted-foreground">Falar comigo</Link></div></div><div className="rounded-3xl border border-dashed border-border bg-muted/60 p-8 text-sm leading-7 text-muted-foreground dark:border-border dark:bg-card dark:text-muted-foreground">Os depoimentos publicados nesta página são apresentados diretamente pela plataforma, sem integração paga com serviços externos.</div></div></section>
    </main>
  );
}

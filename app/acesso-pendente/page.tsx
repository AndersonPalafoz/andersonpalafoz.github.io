import Link from "next/link";
import { Clock3 } from "lucide-react";

export default function PendingAccessPage() {
  return (
    <main className="site-shell flex min-h-[70vh] items-center justify-center bg-muted/60 px-4 py-16 text-foreground dark:bg-background dark:text-foreground sm:px-6 sm:py-20">
      <section className="w-full max-w-xl rounded-3xl border border-border bg-white p-8 text-center shadow-sm dark:border-border dark:bg-card sm:p-12">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border bg-muted text-warn-600 dark:border-border dark:bg-muted dark:text-warn-300" aria-hidden="true">
          <Clock3 size={24} />
        </span>
        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-primary">Acesso em análise</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground sm:text-4xl">Sua conta está aguardando aprovação</h1>
        <p className="mt-5 leading-7 text-muted-foreground dark:text-muted-foreground">
          O cadastro foi realizado, mas o acesso aos cursos e à área do aluno será liberado após a análise de um professor ou administrador.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/" className="rounded-xl bg-primary px-5 py-3 font-semibold text-white transition hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
            Voltar para o início
          </Link>
          <Link href="/contato" className="rounded-xl border border-border bg-white dark:border-border dark:bg-card px-5 py-3 font-semibold text-foreground dark:text-foreground transition hover:border-primary hover:text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
            Falar com Anderson
          </Link>
        </div>
      </section>
    </main>
  );
}

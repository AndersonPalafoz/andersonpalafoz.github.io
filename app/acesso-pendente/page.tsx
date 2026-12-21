import type { Metadata } from "next";
import Link from "next/link";
import { Clock3 } from "lucide-react";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Acesso pendente | Anderson Palafoz",
  description: "Sua conta está aguardando aprovação. Eu analiso seu pedido antes de liberar o acesso.",
};

export default function PendingAccessPage() {
  return (
    <div className="site-shell flex min-h-[70vh] items-center justify-center bg-muted/60 px-4 py-16 text-foreground dark:bg-background dark:text-foreground sm:px-6 sm:py-20">
      <section className="surface-card w-full max-w-xl p-8 text-center sm:p-12">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border bg-muted text-warn-600 dark:border-border dark:bg-muted dark:text-warn-300" aria-hidden="true">
          <Clock3 size={24} />
        </span>
        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-primary">Acesso em análise</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground sm:text-4xl">Sua conta está aguardando aprovação</h1>
        <p className="mt-5 leading-7 text-muted-foreground dark:text-muted-foreground">
          O cadastro foi realizado, mas o acesso aos cursos e à área do aluno só é liberado depois que eu analiso o pedido.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/" className="btn-primary inline-flex min-h-12 items-center justify-center focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
            Voltar para o início
          </Link>
          <Link href="/contato" className="btn-secondary inline-flex min-h-12 items-center justify-center focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
            Fala comigo
          </Link>
        </div>
      </section>
    </div>
  );
}

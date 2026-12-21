import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Acesso negado | Anderson Palafoz",
  description: "Esta área não está liberada para a sua conta. Fale comigo para solicitar acesso.",
};

export default function DeniedAccessPage() {
  return (
    <div className="site-shell flex min-h-[70vh] items-center justify-center bg-muted/60 px-4 py-16 text-foreground dark:bg-background dark:text-foreground sm:px-6 sm:py-20">
      <section className="surface-card w-full max-w-xl p-8 text-center sm:p-12">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border bg-muted text-sm font-black text-primary dark:border-border dark:bg-muted dark:text-brand-300" aria-hidden="true">
          403
        </span>
        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-primary">Acesso não liberado</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-foreground sm:text-4xl">Não é possível acessar esta área</h1>
        <p className="mt-5 leading-7 text-muted-foreground dark:text-muted-foreground">
          Sua conta está bloqueada, suspensa ou ainda não possui autorização para entrar na área do aluno. Me chama pela página de contato que eu verifico seu cadastro.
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

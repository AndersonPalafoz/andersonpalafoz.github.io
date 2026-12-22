import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Verificar certificado | Anderson Palafoz",
  description: "Informe o código de autenticidade para verificar um certificado de conclusão.",
  robots: { index: false, follow: false },
};

type PageProps = {
  searchParams?: Promise<{ code?: string | string[] }>;
};

export default async function VerifyCertificatePage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : {};
  const rawCode = Array.isArray(params.code) ? params.code[0] : params.code;
  const code = rawCode?.trim();

  if (code) {
    redirect(`/verificar/${encodeURIComponent(code)}`);
  }

  return (
    <main className="site-shell flex min-h-[70vh] items-center justify-center bg-muted/60 px-4 py-16 text-foreground dark:bg-background dark:text-foreground sm:px-6 sm:py-20">
      <section className="surface-card w-full max-w-xl p-8 sm:p-12">
        <span
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border bg-muted text-primary dark:border-border dark:bg-muted"
          aria-hidden="true"
        >
          <ShieldCheck size={24} />
        </span>
        <p className="mt-6 text-center text-base font-semibold uppercase tracking-[0.18em] text-primary">
          Validação de autenticidade
        </p>
        <h1 className="mt-3 text-center text-3xl font-black tracking-tight text-foreground dark:text-foreground sm:text-4xl">
          Verificar certificado
        </h1>
        <p className="mt-5 text-center text-base leading-7 text-muted-foreground dark:text-muted-foreground">
          Informe o código de autenticidade impresso no certificado ou escaneie o QR Code do documento.
        </p>

        <form action="/verificar" method="get" className="mt-8 space-y-4">
          <div>
            <label htmlFor="certificate-code" className="text-base font-bold text-foreground dark:text-foreground">
              Código de autenticidade
            </label>
            <input
              id="certificate-code"
              name="code"
              type="text"
              required
              autoComplete="off"
              placeholder="AP-CERT-..."
              className="mt-2 min-h-12 w-full rounded-lg border border-border bg-background px-4 py-3 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 dark:border-border dark:bg-card dark:text-foreground"
            />
          </div>
          <button
            type="submit"
            className="btn-primary inline-flex min-h-12 w-full items-center justify-center text-base focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
          >
            Verificar
          </button>
        </form>

        <p className="mt-6 text-center text-base text-muted-foreground dark:text-muted-foreground">
          <Link href="/" className="font-bold text-primary hover:underline">
            Voltar para o início
          </Link>
        </p>
      </section>
    </main>
  );
}

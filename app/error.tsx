"use client";

import Link from "next/link";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-6 py-16 text-center">
      <div className="max-w-md">
        <p className="text-sm font-bold uppercase tracking-widest text-primary">Algo deu errado</p>
        <h1 className="mt-3 text-3xl font-black text-foreground">Não foi possível carregar o conteúdo</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Tente novamente ou volte para a página inicial para continuar navegando.</p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" onClick={() => reset()} className="rounded-full bg-primary px-5 py-3 text-sm font-bold text-white hover:bg-primary/90">Tentar novamente</button>
          <Link href="/" className="rounded-lg border border-border px-5 py-3 text-sm font-bold text-foreground hover:bg-muted/60">Voltar para Home</Link>
        </div>
      </div>
    </div>
  );
}

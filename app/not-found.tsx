import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-6 py-16 text-center">
      <div className="max-w-md">
        <p className="text-base font-bold uppercase tracking-widest text-primary">404</p>
        <h1 className="mt-3 text-3xl font-black text-foreground">Página não encontrada</h1>
        <p className="mt-3 text-base leading-7 text-muted-foreground">O endereço pode ter sido alterado ou o conteúdo ainda não está disponível.</p>
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-primary px-5 py-3 text-base font-bold text-white hover:bg-primary/90">Voltar para a página inicial</Link>
      </div>
    </div>
  );
}

import Link from "next/link";
import { GrammarDrill } from "@/components/grammar-drill";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({
  title: "Treino rápido de gramática | Anderson Palafoz",
  description:
    "Frases curtas de gramática com correção na hora e link para revisar cada estrutura, sem cadastro.",
  path: "/praticar/gramatica",
});

export default function PraticarGramaticaPage() {
  return (
    <div className="w-full bg-background px-4 py-12 sm:py-16 md:px-8 lg:px-16">
      <div className="mx-auto max-w-3xl">
        <p className="section-kicker mb-3">Praticar · poucos minutos</p>
        <h1 className="break-words text-3xl font-black tracking-tight text-[#0B1F3A] dark:text-foreground sm:text-4xl">
          Gramática em frases curtas, com correção na hora.
        </h1>
        <p className="mb-10 mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
          Escolha a alternativa e veja na hora a estrutura trabalhada e onde
          revisar. Sem cadastro. Quer saber seu nível antes?{" "}
          <Link
            href="/teste-de-nivel"
            className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4 dark:text-brand-300"
          >
            Faça o teste de nível gratuito
          </Link>
          .
        </p>
        <GrammarDrill />
      </div>
    </div>
  );
}

import Link from "next/link";
import { LevelTestQuiz } from "@/components/level-test-quiz";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({ title: "Teste de nível de inglês gratuito | Anderson Palafoz", description: "Em 10 perguntas rápidas, descubra seu nível de inglês (A1–B2). Depois, agende uma aula experimental gratuita de cerca de 30 minutos no WhatsApp para confirmar o nível em conversa.", path: "/teste-de-nivel" });

export default function TesteDeNivelPage() {
  return (
    <div className="w-full bg-background px-4 py-16 md:px-8 lg:px-16">
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 max-w-3xl">
          <p className="section-kicker mb-3">
            Teste gratuito · poucos minutos
          </p>
          <h1 className="text-4xl font-black tracking-tight text-foreground md:text-5xl">
            Em 10 perguntas, a gente descobre seu nível.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            São 10 perguntas rápidas de gramática e vocabulário, do básico ao
            intermediário-avançado. No final você vê seu nível estimado (A1–B2) e o
            próximo passo — e pode agendar uma aula experimental gratuita de cerca de 30
            minutos para confirmar o nível em conversa comigo.
          </p>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
            Quer entender o que cada resultado significa?{" "}
            <Link href="/niveis" className="font-bold text-primary underline underline-offset-4 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200">
              Veja os níveis A1, A2, B1 e B2
            </Link>
            .
          </p>
        </div>

        <LevelTestQuiz />
      </div>
    </div>
  );
}

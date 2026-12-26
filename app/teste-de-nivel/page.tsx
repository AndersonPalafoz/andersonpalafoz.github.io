import Link from "next/link";
import { LevelTestQuiz } from "@/components/level-test-quiz";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({ title: "Teste de nível de inglês gratuito | Anderson Palafoz", description: "Teste de nível de inglês gratuito, sem cadastro e sem deixar contato: 16 perguntas adaptativas de gramática, vocabulário, leitura e escuta, resultado A1–C1 na hora. Depois, se quiser, confirme o nível na aula experimental gratuita online de cerca de 30 minutos.", path: "/teste-de-nivel" });

export default function TesteDeNivelPage() {
  return (
    <div className="w-full bg-background px-4 py-12 sm:py-16 md:px-8 lg:px-16">
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 max-w-3xl">
          <p className="section-kicker mb-3">
            Teste gratuito · poucos minutos
          </p>
          <h1 className="break-words text-3xl font-black tracking-tight text-[#0B1F3A] dark:text-foreground sm:text-4xl md:text-5xl">
            Em 16 perguntas, a gente descobre seu nível.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            São 16 perguntas de gramática, vocabulário, leitura e escuta, do básico ao
            avançado. O teste é adaptativo: acertando, as perguntas sobem de nível;
            errando, descem — assim ninguém fica preso em pergunta fácil ou impossível. Você vê o resultado na hora, <strong className="text-foreground">sem cadastro e sem deixar e-mail ou WhatsApp</strong> —
            é uma autoavaliação para você se situar, não um exame oficial nem um
            certificado. Se quiser, depois a gente confirma o nível em conversa na
            aula experimental gratuita online de cerca de 30 minutos.
          </p>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
            Responda sem consultar tradutor: o que vale aqui é o que você já sabe hoje.
            Quer entender o que cada resultado significa?{" "}
            <Link href="/niveis" className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200">
              Veja o que significa cada nível
            </Link>
            .
          </p>
        </div>

        <LevelTestQuiz />
      </div>
    </div>
  );
}

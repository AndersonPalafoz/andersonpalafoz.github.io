import { LevelTestQuiz } from "@/components/level-test-quiz";

export const metadata = {
  title: "Teste de nível de inglês gratuito | Anderson Palafoz",
  description:
    "Descubra seu nível de inglês (A1–B2) em poucos minutos com um teste rápido e gratuito. Depois, agende uma aula experimental de 20 minutos no WhatsApp.",
};

export default function TesteDeNivelPage() {
  return (
    <div className="w-full bg-white px-4 py-16 dark:bg-slate-950 md:px-8 lg:px-16">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto mb-10 max-w-3xl text-center">
          <p className="mb-3 text-xs font-black uppercase tracking-[0.18em] text-red-600">
            Teste gratuito · poucos minutos
          </p>
          <h1 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white md:text-5xl">
            Descubra seu nível de inglês
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-300">
            Responda 10 perguntas rápidas de gramática e vocabulário, do básico ao
            intermediário-avançado. No final você vê seu nível estimado (A1–B2) e o
            próximo passo — e pode agendar uma aula experimental gratuita de 20
            minutos para confirmar o nível em conversa.
          </p>
        </div>

        <LevelTestQuiz />
      </div>
    </div>
  );
}

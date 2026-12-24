import {
  PILOT_L1_STUDENT_SCREEN_RULES,
  PILOT_L2_PRINT_OFFLINE_RULES,
  PILOT_LESSON_SKELETONS,
  pilotSkeletonGaps,
} from "@/lib/pilotos-licoes-molde";

export const metadata = {
  title: "Pilotos de lição (molde) | Anderson Palafoz",
  description: "Molde estrutural não aprovado das lições presenciais piloto, só para o professor.",
};

/**
 * Pilotos L1–L3 como molde do professor: estrutura e travas, sem conteúdo
 * aprovado, sem preço e sem gabarito. A rota vive sob app/professor, cujo
 * layout exige acesso ao portal do professor e marca noindex — nada aqui
 * é página pública nem material do aluno.
 */
export default function ProfessorPilotosPage() {
  return (
    <main className="min-h-screen bg-muted/60 px-4 py-6 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="page-container space-y-6">
        <section className="space-y-3">
          <p className="text-base font-black uppercase tracking-wide text-[#B5121B]">
            Molde não aprovado — só professor
          </p>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Pilotos de lição presencial</h1>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground">
            Estrutura L1–L3 (tela da lição, imprimível/offline e editor com checklist) incorporada
            como molde. Conteúdo, mídia, áudio e preço continuam pendentes de decisão sua — nada
            desta página vai para o aluno nem para página pública, e nenhum gabarito vive aqui.
          </p>
        </section>

        {PILOT_LESSON_SKELETONS.map((lesson) => (
          <section key={lesson.key} className="space-y-3 rounded-lg border border-border bg-card p-5">
            <h2 className="text-xl font-black">{lesson.label}</h2>
            <p className="text-base text-muted-foreground">{lesson.objectivePlaceholder}</p>
            <p className="text-base text-muted-foreground">{lesson.targetWordsPlaceholder}</p>
            <ol className="space-y-2">
              {lesson.steps.map((step, index) => (
                <li key={`${lesson.key}-${index}`} className="flex flex-wrap gap-x-3 gap-y-1 text-base">
                  <span className="font-black">{index + 1}.</span>
                  <span className="font-bold uppercase">{step.timing}</span>
                  <span className="font-bold uppercase">{step.esaStage}</span>
                  <span>{step.skill}</span>
                  <span>{step.minutes} min</span>
                  <span className="text-muted-foreground">{step.fillIn}</span>
                </li>
              ))}
            </ol>
            <h3 className="text-base font-black">Lacunas antes de qualquer uso real</h3>
            <ul className="list-disc space-y-1 pl-6 text-base">
              {pilotSkeletonGaps(lesson).map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
          </section>
        ))}

        <section className="space-y-3 rounded-lg border border-border bg-card p-5">
          <h2 className="text-xl font-black">L1 — tela da lição (regras do formato)</h2>
          <ul className="list-disc space-y-1 pl-6 text-base">
            {PILOT_L1_STUDENT_SCREEN_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </section>

        <section className="space-y-3 rounded-lg border border-border bg-card p-5">
          <h2 className="text-xl font-black">L2 — imprimível e offline (regras)</h2>
          <ul className="list-disc space-y-1 pl-6 text-base">
            {PILOT_L2_PRINT_OFFLINE_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <p className="text-base text-muted-foreground">
            L3 — editor: ficha de licença obrigatória por arquivo de mídia (fonte, autor, licença,
            URL https, data de conferência e porquê); nunca NC, ND só sem adaptar e BY-SA só com
            sua aprovação expressa.
          </p>
        </section>
      </div>
    </main>
  );
}

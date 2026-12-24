import Link from "next/link";
import {
  PILOT_APPROVAL_CHECKLIST,
  PILOT_APPROVAL_FLOW,
  PILOT_ESA_LABELS,
  PILOT_GLOSSARY,
  PILOT_L1_STUDENT_SCREEN_RULES,
  PILOT_L2_PRINT_OFFLINE_RULES,
  PILOT_LESSON_SKELETONS,
  PILOT_SKILL_LABELS,
  PILOT_TIMING_LABELS,
  pilotSkeletonGaps,
  pilotTotalMinutes,
} from "@/lib/pilotos-licoes-molde";

export const metadata = {
  title: "Pilotos de lição (molde) | Anderson Palafoz",
  description: "Molde estrutural não aprovado das lições presenciais piloto, só para o professor.",
};

const ctaPrimary =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2";
const ctaSecondary =
  "inline-flex min-h-11 items-center justify-center rounded-lg border-2 border-[#0B1F3A] bg-card px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 dark:border-foreground dark:text-foreground";
const sectionCard = "space-y-4 rounded-lg border border-border bg-card p-5";

/**
 * Pilotos L1–L3 como molde do professor: estrutura, fluxo de aprovação,
 * checklist e glossário — sem conteúdo aprovado, sem preço e sem gabarito.
 * A rota vive sob app/professor, cujo layout exige acesso ao portal do
 * professor e marca noindex — nada aqui é página pública nem do aluno.
 * Nenhum botão desta página aprova ou publica: aprovar é decisão expressa
 * de Anderson fora do molde (passo 4 do fluxo).
 */
export default function ProfessorPilotosPage() {
  return (
    <main aria-labelledby="pilotos-titulo" className="min-h-screen bg-muted/60 px-4 py-6 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="page-container space-y-6">
        <section aria-labelledby="pilotos-titulo" className="space-y-4">
          <p className="text-base font-black uppercase tracking-wide text-[#8F0E15] dark:text-[#FCA5A5]">
            Molde não aprovado — só professor
          </p>
          <h1 id="pilotos-titulo" className="text-3xl font-black tracking-tight sm:text-4xl">
            Pilotos de lição presencial
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground">
            Estrutura L1–L3 (tela da lição, imprimível/offline e editor com checklist) incorporada
            como molde. Conteúdo, mídia, áudio e preço continuam pendentes de decisão sua — nada
            desta página vai para o aluno nem para página pública, e nenhum gabarito vive aqui.
          </p>
          <div className="flex flex-wrap gap-3">
            <a href="#checklist-aprovacao" className={ctaPrimary}>
              Ver o que falta para aprovar
            </a>
            <a href="#fluxo-aprovacao" className={ctaSecondary}>
              Como funciona a aprovação
            </a>
            <Link href="/professor/materiais" className={ctaSecondary}>
              Materiais do professor
            </Link>
          </div>
          <nav aria-label="Nesta página" className="flex flex-wrap gap-x-5 gap-y-1 text-base font-bold">
            {[
              ["#pilotos-molde", "Os dois pilotos"],
              ["#fluxo-aprovacao", "Fluxo de aprovação"],
              ["#checklist-aprovacao", "Checklist"],
              ["#regras-formato", "Regras L1–L3"],
              ["#glossario", "Glossário"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]"
              >
                {label}
              </a>
            ))}
          </nav>
        </section>

        <section id="fluxo-aprovacao" aria-labelledby="fluxo-titulo" className={sectionCard}>
          <h2 id="fluxo-titulo" className="text-xl font-black">
            Fluxo de aprovação
          </h2>
          <p className="text-base text-muted-foreground">
            Nada chega ao aluno antes do passo 4. Esta lista descreve o processo; ela não registra
            aprovação nenhuma.
          </p>
          <ol className="space-y-3">
            {PILOT_APPROVAL_FLOW.map((item) => (
              <li key={item.step} className="flex gap-3 text-base">
                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0B1F3A] text-base font-black text-white"
                >
                  {item.step}
                </span>
                <span>
                  <span className="font-black">
                    Passo {item.step}: {item.title}
                  </span>{" "}
                  <span className="font-bold text-[#8F0E15] dark:text-[#FCA5A5]">(pendente — {item.owner})</span>
                  <span className="block text-muted-foreground">{item.detail}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <div id="pilotos-molde" className="space-y-6">
          {PILOT_LESSON_SKELETONS.map((lesson) => (
            <section key={lesson.key} aria-labelledby={`${lesson.key}-titulo`} className={sectionCard}>
              <h2 id={`${lesson.key}-titulo`} className="text-xl font-black">
                {lesson.label}
              </h2>
              <p className="text-base">
                <span className="font-black">Objetivo:</span>{" "}
                <span className="text-muted-foreground">{lesson.objectivePlaceholder}</span>
              </p>
              <p className="text-base">
                <span className="font-black">Palavras-alvo:</span>{" "}
                <span className="text-muted-foreground">{lesson.targetWordsPlaceholder}</span>
              </p>
              <p className="text-base text-muted-foreground">
                {lesson.steps.length} passos · {pilotTotalMinutes(lesson)} minutos estimados no molde
                (antes, durante e depois da aula).
              </p>
              <div
                role="region"
                aria-label={`Tabela de passos de ${lesson.label}. Role na horizontal se precisar.`}
                tabIndex={0}
                className="overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]"
              >
                <table className="w-full min-w-[42rem] border-collapse text-left text-base">
                  <caption className="p-3 text-left font-black">
                    Passos do molde: momento, etapa ESA, habilidade, tempo e o que preencher
                  </caption>
                  <thead>
                    <tr className="bg-[#0B1F3A] text-white">
                      <th scope="col" className="p-3 font-black">Passo</th>
                      <th scope="col" className="p-3 font-black">Momento</th>
                      <th scope="col" className="p-3 font-black">Etapa ESA</th>
                      <th scope="col" className="p-3 font-black">Habilidade</th>
                      <th scope="col" className="p-3 font-black">Tempo</th>
                      <th scope="col" className="p-3 font-black">O que preencher</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lesson.steps.map((step, index) => (
                      <tr key={`${lesson.key}-${index}`} className="border-t border-border align-top">
                        <th scope="row" className="p-3 font-black">{index + 1}</th>
                        <td className="p-3">{PILOT_TIMING_LABELS[step.timing]}</td>
                        <td className="p-3">{PILOT_ESA_LABELS[step.esaStage]}</td>
                        <td className="p-3">{PILOT_SKILL_LABELS[step.skill]}</td>
                        <td className="p-3">{step.minutes} min</td>
                        <td className="p-3 text-muted-foreground">{step.fillIn}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3 className="text-base font-black">Lacunas antes de qualquer uso real</h3>
              <ul className="list-disc space-y-1 pl-6 text-base">
                {pilotSkeletonGaps(lesson).map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section id="checklist-aprovacao" aria-labelledby="checklist-titulo" className={sectionCard}>
          <h2 id="checklist-titulo" className="text-xl font-black">
            Checklist de aprovação
          </h2>
          <p className="text-base text-muted-foreground">
            Todos os itens estão pendentes enquanto o molde não é preenchido. Item marcado como
            bloqueante impede liberar a lição ao aluno. Esta lista é conferência visual; ela não
            salva marcações nem aprova nada sozinha.
          </p>
          <ul className="space-y-2">
            {PILOT_APPROVAL_CHECKLIST.map((item) => (
              <li key={item.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-base">
                <span aria-hidden="true" className="font-black">☐</span>
                <span>{item.label}</span>
                <span className="font-bold text-[#8F0E15] dark:text-[#FCA5A5]">
                  pendente{item.blocking ? " · bloqueante" : ""}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <a href="#fluxo-aprovacao" className={ctaSecondary}>
              Rever o fluxo de aprovação
            </a>
            <Link href="/professor" className={ctaSecondary}>
              Voltar à visão docente
            </Link>
          </div>
        </section>

        <section id="regras-formato" aria-labelledby="regras-titulo" className={sectionCard}>
          <h2 id="regras-titulo" className="text-xl font-black">
            Regras do formato L1–L3
          </h2>
          <h3 className="text-base font-black">L1 — tela da lição do aluno</h3>
          <ul className="list-disc space-y-1 pl-6 text-base">
            {PILOT_L1_STUDENT_SCREEN_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <h3 className="text-base font-black">L2 — imprimível e offline</h3>
          <ul className="list-disc space-y-1 pl-6 text-base">
            {PILOT_L2_PRINT_OFFLINE_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <h3 className="text-base font-black">L3 — editor e licença de mídia</h3>
          <p className="text-base text-muted-foreground">
            Ficha de licença obrigatória por arquivo de mídia (fonte, autor, licença, URL https,
            data de conferência e porquê); nunca NC, ND só sem adaptar e BY-SA só com sua aprovação
            expressa.
          </p>
        </section>

        <section id="glossario" aria-labelledby="glossario-titulo" className={sectionCard}>
          <h2 id="glossario-titulo" className="text-xl font-black">
            Glossário
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            {PILOT_GLOSSARY.map((entry) => (
              <div key={entry.term} className="space-y-1">
                <dt className="text-base font-black">{entry.term}</dt>
                <dd className="text-base text-muted-foreground">{entry.meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </main>
  );
}

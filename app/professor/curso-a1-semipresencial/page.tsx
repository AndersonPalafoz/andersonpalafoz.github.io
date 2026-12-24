import {
  A1_COURSE,
  A1_COURSE_PLAN,
  A1_DECISIONS,
  A1_LICENSED_MEDIA_REFS,
  A1_SESSIONS,
  A1_UNITS,
  a1CourseGaps,
  a1DisplayModality,
} from "@/lib/curso-a1-semipresencial";

export const metadata = {
  title: "Curso A1 semipresencial (molde) | Anderson Palafoz",
  description: "Estrutura completa do curso A1 de 1 ano semipresencial, 2h/semana, só para o professor.",
};

/**
 * Molde do curso A1 (1 ano, semipresencial, 2h/semana) na área do
 * professor: 10 unidades, 40 semanas, 80 sessões ESA. Sem preço,
 * sem gabarito e sem conteúdo aprovado — Anderson aprova antes de
 * virar curso no banco/vitrine.
 */
export default function ProfessorCursoA1Page() {
  return (
    <main className="min-h-screen bg-muted/60 px-4 py-6 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="page-container space-y-6">
        <section className="space-y-3">
          <p className="text-base font-black uppercase tracking-wide text-[#B5121B]">
            Molde não aprovado — só professor
          </p>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{A1_COURSE.title}</h1>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground">
            {A1_COURSE_PLAN.summary} Modalidade derivada: {a1DisplayModality()}. Preço: não
            definido (decisão sua). {A1_SESSIONS.length} sessões desenhadas; nada aqui vai para o
            aluno nem para a vitrine antes da sua aprovação.
          </p>
          <ul className="list-disc space-y-1 pl-6 text-base">
            {a1CourseGaps().map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </section>

        <section className="space-y-3 rounded-lg border border-border bg-card p-5">
          <h2 className="text-xl font-black">Decisões D0–D6 — pendentes de você</h2>
          <p className="text-base text-muted-foreground">
            Recomendada é proposta, não aprovação: responda “recomendadas em tudo” ou ajuste item
            a item. Nada aqui libera aluno, vitrine ou preço; abrir turma continua decisão
            expressa separada, depois do checklist de liberação.
          </p>
          <ol className="space-y-4">
            {A1_DECISIONS.map((decision) => (
              <li key={decision.id} className="space-y-1 text-base">
                <p>
                  <strong>
                    {decision.id} — {decision.title}
                  </strong>{" "}
                  <span className="text-muted-foreground">(pendente da sua decisão)</span>
                </p>
                <p>
                  <strong>Recomendada:</strong> {decision.recommended}
                </p>
                <p className="text-muted-foreground">
                  <strong>Alternativas:</strong> {decision.alternatives}
                </p>
                <p className="text-muted-foreground">
                  <strong>Impacto:</strong> {decision.impact}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {A1_UNITS.map((unit, index) => (
          <section key={unit.title} className="space-y-3 rounded-lg border border-border bg-card p-5">
            <h2 className="text-xl font-black">
              Unidade {index + 1} — {unit.title}
            </h2>
            <p className="text-base text-muted-foreground">
              Semanas {index * 4 + 1}–{index * 4 + 4} · 8 sessões (4 online + 4 presenciais) · 8h
            </p>
            <h3 className="text-base font-black">Ao final, o aluno consegue</h3>
            <ul className="list-disc space-y-1 pl-6 text-base">
              {unit.canDo.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="text-base">
              <strong>Vocabulário:</strong> {unit.vocabulary.join(" · ")}
            </p>
            <p className="text-base">
              <strong>Gramática:</strong> {unit.grammar}
            </p>
            <p className="text-base">
              <strong>Pronúncia:</strong> {unit.pronunciation}
            </p>
            <ol className="space-y-1 text-base">
              {unit.weekFocus.map((focus, week) => (
                <li key={focus}>
                  <strong>Semana {index * 4 + week + 1}:</strong> online prepara + presencial ativa
                  — {focus}
                </li>
              ))}
            </ol>
            <p className="text-base">
              <strong>Tarefa final:</strong> {unit.finalTask}
            </p>
            <p className="text-base text-muted-foreground">
              <strong>Mídia útil (brief):</strong> {unit.mediaBrief.why}. Tarefa:{" "}
              {unit.mediaBrief.task}. Alt: {unit.mediaBrief.alt}. Arquivo só com ficha de licença
              (nunca NC; ND só sem adaptar; BY-SA só com sua aprovação).
            </p>
          </section>
        ))}

        <section className="space-y-3 rounded-lg border border-border bg-card p-5">
          <h2 className="text-xl font-black">Avaliação e mídia já licenciada</h2>
          <p className="text-base">{A1_COURSE_PLAN.assessment}</p>
          <ul className="list-disc space-y-1 pl-6 text-base">
            {A1_LICENSED_MEDIA_REFS.map((media) => (
              <li key={media.id}>
                {media.id} (Unidade {media.unit}, {media.license}): {media.note}
              </li>
            ))}
          </ul>
          <p className="text-base text-muted-foreground">
            Próximo passo: você aprova/ajusta unidades e carga; depois o curso é criado no banco
            (trilha aula a aula), materiais por audiência e só então vitrine com preço que você
            definir.
          </p>
        </section>
      </div>
    </main>
  );
}

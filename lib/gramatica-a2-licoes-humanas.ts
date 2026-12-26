/**
 * Lições da Gramática A2 refeitas em volta de material humano
 * (26/12/2026) — não é só trocar o arquivo sintético por um humano.
 *
 * Cada aula passa a ter, derivados do mesmo catálogo
 * (`lib/gramatica-a2-conteudo.json`) para nunca desencontrarem:
 *   - roteiro de vídeo humano: Anderson abre para a câmera, apresenta o
 *     diagrama, o diálogo Ana/Carlos entra em voz humana e Anderson
 *     fecha com a tarefa — nada de diagrama estático com voz sintética;
 *   - listening em duas passadas sobre o áudio humano (gist, depois
 *     detalhe), com as 3 perguntas e o gabarito existentes;
 *   - transcrição idêntica ao diálogo gravado, revelada só depois da
 *     tentativa (o servidor já retira transcrição/gabarito do aluno);
 *   - shadowing das falas do Carlos e da Ana na voz humana gravada,
 *     antes do speaking livre;
 *   - ficha do aluno sem gabarito e gabarito do professor com a mesma
 *     transcrição e as mesmas respostas do listening.
 *
 * Enquanto a gravação humana não existe, áudio/vídeo sintéticos ficam
 * fora da visão do aluno (ver `lib/midia-humana.ts`): a aula continua
 * com imagem, texto, atividades e materiais, sem listening fingido.
 */
import catalog from "./gramatica-a2-conteudo.json";

type CatalogLesson = (typeof catalog.lessons)[number];

export type HumanLessonPlan = {
  order: number;
  slug: string;
  title: string;
  topic: string;
  /** Arquivos humanos que substituem os sintéticos, mesmo objectPath. */
  audioObjectPath: string;
  videoObjectPath: string;
  /** Transcrição exata do diálogo a gravar (Ana/Carlos). */
  transcript: string;
  dialogue: { speaker: string; line: string }[];
  videoScript: { beat: string; direction: string; spoken: string }[];
  listeningStages: { stage: string; instruction: string }[];
  listeningQuestions: CatalogLesson["listening"]["questions"];
  shadowingLines: string[];
  answerKey: { questionId: string; correctOption: string; evidence: string }[];
};

const pad = (order: number) => String(order).padStart(2, "0");

export function buildHumanLessonPlan(lesson: CatalogLesson): HumanLessonPlan {
  const dialogue = lesson.study.dialogue.map(([speaker, line]) => ({ speaker, line }));
  const transcript = dialogue.map(({ speaker, line }) => `${speaker}: ${line}`).join("\n");
  const firstExample = lesson.study.examples[0] ?? "";

  return {
    order: lesson.order,
    slug: lesson.slug,
    title: lesson.titleSuggested,
    topic: lesson.topic,
    audioObjectPath: `gramatica-a2/audio/aula-${pad(lesson.order)}.mp3`,
    videoObjectPath: `gramatica-a2/video/aula-${pad(lesson.order)}.mp4`,
    transcript,
    dialogue,
    videoScript: [
      {
        beat: "abertura",
        direction: "Anderson para a câmera, horizontal, luz de frente; título da aula na tela.",
        spoken: `Hello! I am Anderson. Today: ${lesson.topic}.`,
      },
      {
        beat: "diagrama",
        direction: "Diagrama da aula em tela cheia; Anderson narra por cima, sem voz sintética.",
        spoken: firstExample,
      },
      {
        beat: "dialogo",
        direction:
          "Diálogo Ana/Carlos em voz humana (Anderson = Carlos; segunda voz com termo assinado = Ana). Legenda só com os nomes, sem transcrição, na primeira passada.",
        spoken: transcript,
      },
      {
        beat: "fechamento",
        direction: "Anderson para a câmera com a tarefa da aula.",
        spoken: lesson.image.task,
      },
    ],
    listeningStages: [
      {
        stage: "pre-listening",
        instruction: `Olhe o diagrama e preveja: ${lesson.image.task}`,
      },
      {
        stage: "gist",
        instruction: "Ouça o diálogo humano uma vez, sem pausar: quem fala, onde e sobre o quê?",
      },
      {
        stage: "detalhe",
        instruction: "Ouça de novo e responda às 3 perguntas. Só depois confira a transcrição.",
      },
      {
        stage: "transcricao",
        instruction:
          "Transcrição revelada após a tentativa: marque a frase que prova cada resposta e repita em voz alta (shadowing) com a gravação.",
      },
    ],
    listeningQuestions: lesson.listening.questions,
    shadowingLines: dialogue.map(({ line }) => line),
    answerKey: lesson.listening.questions.map((question) => ({
      questionId: question.id,
      correctOption: question.options[question.correctIndex],
      evidence: question.explanation,
    })),
  };
}

export const HUMAN_LESSON_PLANS: HumanLessonPlan[] =
  catalog.lessons.map(buildHumanLessonPlan);

/**
 * Alinhamento gabarito × transcrição: a evidência de cada resposta tem
 * de existir no diálogo gravado (normalizando caixa/pontuação e o
 * prefixo explicativo em português, ex.: "Ana diz: ...").
 */
export function answerKeyAlignmentProblems(plan: HumanLessonPlan): string[] {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9 ]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const transcript = normalize(plan.transcript);
  const problems: string[] = [];
  for (const key of plan.answerKey) {
    const evidence = normalize(key.evidence.split(":").pop() ?? key.evidence);
    const words = evidence.split(" ").filter((word) => word.length > 3);
    const hits = words.filter((word) => transcript.includes(word)).length;
    if (words.length > 0 && hits === 0) {
      problems.push(
        `aula ${plan.order} ${key.questionId}: evidência "${key.evidence}" não aparece na transcrição`,
      );
    }
  }
  return problems;
}

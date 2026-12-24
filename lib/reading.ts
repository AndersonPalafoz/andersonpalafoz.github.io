/**
 * Reading interativo sem migração perigosa (Fase 3).
 *
 * O tipo `activity_type` do banco não tem "reading" e adicionar valor a
 * enum em produção é migração com gate próprio. Fundação compatível:
 * atividade existente (exercise/quiz) com `metadata.skill = "reading"` e
 * `metadata.reading = { ... }` (jsonb já existente). Quando a fundação
 * de sessões/0094 fechar, este formato migra para o tipo próprio.
 *
 * Gabarito (answer/explanation) NUNCA vai para o aluno antes de
 * responder: `sanitizeReadingForStudent` remove, e a correção é no
 * servidor (`gradeReading`), que só então devolve explicações.
 */

export type ReadingQuestionKind =
  | "gist"
  | "detail"
  | "inference"
  | "vocabulary"
  | "true-false"
  | "order";

export type ReadingQuestion = {
  id: string;
  kind: ReadingQuestionKind;
  prompt: string;
  options: string[];
  /** Índice da alternativa certa — só no servidor. */
  answer: number;
  /** Explicação curta — só depois de responder. */
  explanation: string;
};

export type ReadingActivity = {
  /** Nível CEFR do texto (A1–C2). */
  level: string;
  /** Objetivo de leitura em PT curto. */
  objective: string;
  /** Tempo estimado em minutos. */
  minutes: number;
  /** Até 3 palavras de pré-leitura. */
  preReadingWords: string[];
  /** Texto em inglês (parágrafos separados por linha em branco). */
  text: string;
  questions: ReadingQuestion[];
};

export type StudentReadingActivity = Omit<ReadingActivity, "questions"> & {
  questions: Omit<ReadingQuestion, "answer" | "explanation">[];
};

const KINDS: ReadingQuestionKind[] = [
  "gist",
  "detail",
  "inference",
  "vocabulary",
  "true-false",
  "order",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Lê e valida `metadata.reading`; null se não for reading válido.
 * Com `requireAnswers: false`, aceita a versão já sanitizada do aluno
 * (sem gabarito) — answer vira -1 e nunca deve ser usada p/ corrigir.
 */
export function parseReadingMetadata(
  metadata: unknown,
  opts: { requireAnswers?: boolean } = {},
): ReadingActivity | null {
  if (!isRecord(metadata)) return null;
  if (metadata.skill !== "reading" && !isRecord(metadata.reading)) return null;
  const raw = metadata.reading;
  if (!isRecord(raw)) return null;
  const text = typeof raw.text === "string" ? raw.text.trim() : "";
  if (!text || !Array.isArray(raw.questions) || raw.questions.length === 0) return null;

  const questions: ReadingQuestion[] = [];
  for (const item of raw.questions) {
    if (!isRecord(item)) return null;
    const options = Array.isArray(item.options)
      ? item.options.filter((o): o is string => typeof o === "string" && o.trim().length > 0)
      : [];
    const answer = typeof item.answer === "number" ? item.answer : -1;
    if (
      typeof item.id !== "string" ||
      !item.id ||
      typeof item.prompt !== "string" ||
      !item.prompt.trim() ||
      options.length < 2 ||
      (opts.requireAnswers !== false && (answer < 0 || answer >= options.length))
    ) {
      return null;
    }
    questions.push({
      id: item.id,
      kind: KINDS.includes(item.kind as ReadingQuestionKind)
        ? (item.kind as ReadingQuestionKind)
        : "detail",
      prompt: item.prompt.trim(),
      options,
      answer,
      explanation:
        typeof item.explanation === "string" ? item.explanation.trim() : "",
    });
  }

  return {
    level: typeof raw.level === "string" && raw.level.trim() ? raw.level.trim() : "A2",
    objective:
      typeof raw.objective === "string" && raw.objective.trim()
        ? raw.objective.trim()
        : "Leia o texto e responda às perguntas.",
    minutes:
      typeof raw.minutes === "number" && raw.minutes > 0 ? Math.round(raw.minutes) : 5,
    preReadingWords: Array.isArray(raw.preReadingWords)
      ? raw.preReadingWords
          .filter((w): w is string => typeof w === "string" && w.trim().length > 0)
          .slice(0, 3)
      : [],
    text,
    questions,
  };
}

/** Versão do aluno: sem gabarito nem explicação. */
export function sanitizeReadingForStudent(
  reading: ReadingActivity,
): StudentReadingActivity {
  return {
    ...reading,
    questions: reading.questions.map(({ answer: _answer, explanation: _explanation, ...q }) => q),
  };
}

/**
 * Remove o gabarito de reading de qualquer metadata que vá para o aluno
 * (ex.: lista de atividades da aula). Mantém o resto do metadata.
 */
export function stripReadingAnswersFromMetadata(metadata: unknown): unknown {
  if (!isRecord(metadata) || !isRecord(metadata.reading)) return metadata;
  const reading = parseReadingMetadata(metadata);
  if (!reading) {
    const { reading: _invalid, ...rest } = metadata;
    return rest;
  }
  return { ...metadata, reading: sanitizeReadingForStudent(reading) };
}

export type ReadingGrade = {
  score: number;
  total: number;
  percent: number;
  results: {
    id: string;
    correct: boolean;
    chosen: number | null;
    answer: number;
    explanation: string;
  }[];
};

/** Corrige no servidor; explicações só saem daqui, depois da tentativa. */
export function gradeReading(
  reading: ReadingActivity,
  answers: Record<string, unknown>,
): ReadingGrade {
  const results = reading.questions.map((question) => {
    const raw = answers[question.id];
    const chosen =
      typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw < question.options.length
        ? raw
        : null;
    return {
      id: question.id,
      correct: chosen === question.answer,
      chosen,
      answer: question.answer,
      explanation: question.explanation,
    };
  });
  const score = results.filter((r) => r.correct).length;
  return {
    score,
    total: results.length,
    percent: results.length ? Math.round((score / results.length) * 100) : 0,
    results,
  };
}

/**
 * MOLDE/EXEMPLAR — conteúdo genérico seguro, NÃO aprovado por Anderson.
 * Serve de modelo de formato para o professor montar readings reais
 * (metadata.skill="reading"); não é publicado como conteúdo do curso.
 */
export const READING_EXEMPLAR_METADATA = {
  skill: "reading",
  reading: {
    level: "A2",
    objective: "Exemplar (molde): entender a ideia principal e um detalhe.",
    minutes: 4,
    preReadingWords: ["market", "early", "fresh"],
    text: "On Saturday, Ana goes to the market early in the morning. She buys fresh fruit and bread for her family.\n\nThe market is busy, but Ana likes it. She talks to the sellers and always finds good prices before nine o'clock.",
    questions: [
      {
        id: "q1",
        kind: "gist",
        prompt: "What is the text mainly about?",
        options: [
          "Ana's Saturday at the market",
          "Ana's job at a school",
          "A trip to the beach",
        ],
        answer: 0,
        explanation: "O texto inteiro conta a ida da Ana ao mercado no sábado.",
      },
      {
        id: "q2",
        kind: "detail",
        prompt: "What does Ana buy?",
        options: ["Books and pens", "Fresh fruit and bread", "A new dress"],
        answer: 1,
        explanation: "“She buys fresh fruit and bread for her family.”",
      },
      {
        id: "q3",
        kind: "true-false",
        prompt: "True or false: Ana goes to the market late at night.",
        options: ["True", "False"],
        answer: 1,
        explanation: "Ela vai “early in the morning” (cedo de manhã).",
      },
    ],
  },
} as const;

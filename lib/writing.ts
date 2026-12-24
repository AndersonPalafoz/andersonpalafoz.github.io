/**
 * Writing (Fase 4 do plano de habilidades, 23/12/2026).
 *
 * Regras fixas: nota vazia nunca vira 0 nem nota inventada; a rubrica é um
 * MOLDE de 5 níveis para Anderson aprovar/ajustar critério a critério — ela
 * não gera nota automaticamente. Texto do aluno não sai do site sem opt-in
 * explícito (ver lib/languagetool.ts, desligado por padrão).
 */

export const WRITING_MAX_CHARS = 20000;

export type WritingPromptConfig = {
  genre: string | null;
  objective: string | null;
  minWords: number | null;
  maxWords: number | null;
};

/** Lê a configuração da tarefa de `activities.metadata.writing` sem inventar faixa. */
export function parseWritingPromptConfig(metadata: unknown): WritingPromptConfig {
  const record =
    metadata && typeof metadata === "object"
      ? ((metadata as Record<string, unknown>).writing as Record<string, unknown> | undefined)
      : undefined;
  const text = (value: unknown) =>
    typeof value === "string" && value.trim() ? value.trim().slice(0, 300) : null;
  const words = (value: unknown) => {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 && parsed <= 5000 ? parsed : null;
  };
  const minWords = words(record?.minWords);
  const maxWords = words(record?.maxWords);
  return {
    genre: text(record?.genre),
    objective: text(record?.objective),
    minWords,
    // Faixa invertida é erro de cadastro: ignora o teto em vez de travar o aluno.
    maxWords: minWords !== null && maxWords !== null && maxWords < minWords ? null : maxWords,
  };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export type WritingValidation =
  | { ok: true; wordCount: number }
  | { ok: false; wordCount: number; error: string };

export function validateWritingSubmission(
  text: string,
  config: WritingPromptConfig,
): WritingValidation {
  const wordCount = countWords(text);
  if (text.length > WRITING_MAX_CHARS) {
    return { ok: false, wordCount, error: `O texto deve ter no máximo ${WRITING_MAX_CHARS.toLocaleString("pt-BR")} caracteres.` };
  }
  if (wordCount === 0) {
    return { ok: false, wordCount, error: "Escreva seu texto antes de entregar." };
  }
  if (config.minWords !== null && wordCount < config.minWords) {
    return {
      ok: false,
      wordCount,
      error: `A tarefa pede pelo menos ${config.minWords} palavras. Você escreveu ${wordCount}. Continue um pouco mais.`,
    };
  }
  if (config.maxWords !== null && wordCount > config.maxWords) {
    return {
      ok: false,
      wordCount,
      error: `A tarefa pede no máximo ${config.maxWords} palavras. Você escreveu ${wordCount}. Enxugue o texto antes de entregar.`,
    };
  }
  return { ok: true, wordCount };
}

/** Molde de rubrica: 4 critérios × 5 níveis. Descritores genéricos de molde. */
export const WRITING_RUBRIC_CRITERIA = [
  { key: "taskCoherence", label: "Tarefa e coerência" },
  { key: "vocabulary", label: "Vocabulário" },
  { key: "grammar", label: "Gramática" },
  { key: "spelling", label: "Ortografia e pontuação" },
] as const;

export type WritingRubricKey = (typeof WRITING_RUBRIC_CRITERIA)[number]["key"];
export type WritingRubric = Record<WritingRubricKey, number | null>;

export const WRITING_RUBRIC_LEVELS = [
  { level: 1, label: "1 — Começando" },
  { level: 2, label: "2 — Em desenvolvimento" },
  { level: 3, label: "3 — Adequado" },
  { level: 4, label: "4 — Bom" },
  { level: 5, label: "5 — Excelente" },
] as const;

export const emptyWritingRubric = (): WritingRubric => ({
  taskCoherence: null,
  vocabulary: null,
  grammar: null,
  spelling: null,
});

/** Aceita só níveis inteiros de 1 a 5 ou null (não avaliado). Nunca deriva nota. */
export function parseWritingRubric(value: unknown): WritingRubric | null {
  if (value === undefined || value === null) return emptyWritingRubric();
  if (typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const rubric = emptyWritingRubric();
  for (const { key } of WRITING_RUBRIC_CRITERIA) {
    const raw = record[key];
    if (raw === undefined || raw === null || raw === "") continue;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 5) return null;
    rubric[key] = parsed;
  }
  return rubric;
}

/**
 * Nota opcional do professor: omitida/vazia = null (nunca 0, nunca padrão).
 * Retorna `undefined` quando o valor enviado é inválido.
 */
export function parseOptionalWritingScore(value: unknown): number | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100) return undefined;
  return parsed;
}

export const WRITING_ATTEMPT_STATUSES = [
  "draft",
  "submitted",
  "feedback",
  "rewrite_requested",
] as const;
export type WritingAttemptStatus = (typeof WRITING_ATTEMPT_STATUSES)[number];

export const writingStatusLabel: Record<WritingAttemptStatus, string> = {
  draft: "Rascunho salvo",
  submitted: "Entregue — aguardando correção",
  feedback: "Corrigido pelo professor",
  rewrite_requested: "Reescrita pedida pelo professor",
};

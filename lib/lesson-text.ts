/**
 * Texto livre da aula (reflexão final e anotação pessoal).
 *
 * Regra única, sem inversão: texto PREENCHIDO é aceito e guardado;
 * texto vazio também é aceito (reflexão é opcional e anotação vazia
 * apenas limpa o campo). A única rejeição é passar do limite, com
 * mensagem clara — nunca rejeitar por estar preenchido.
 */
export const LESSON_TEXT_MAX = 10000;

export type LessonTextResult =
  | { ok: true; text: string; filled: boolean }
  | { ok: false; error: string };

export function normalizeLessonText(value: unknown, label = "O texto"): LessonTextResult {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length > LESSON_TEXT_MAX) {
    return { ok: false, error: `${label} excede o limite de 10.000 caracteres.` };
  }
  return { ok: true, text, filled: text.length > 0 };
}

/** Reflexão conta como evidência quando tem conteúdo real (≥3). */
export function reflectionCountsAsEvidence(value: unknown): boolean {
  const result = normalizeLessonText(value, "A reflexão");
  return result.ok && result.text.length >= 3;
}

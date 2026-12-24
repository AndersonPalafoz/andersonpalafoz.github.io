/**
 * Anotações pessoais da aula — regras puras compartilhadas.
 *
 * Uma anotação por (aluno, aula). Criar e editar são o mesmo upsert;
 * salvar vazio LIMPA de verdade (apaga o registro, não deixa cartão
 * vazio na lista). Anotação excluída por administrador não volta.
 */
import { normalizeLessonText } from "@/lib/lesson-text";

export type NoteSaveDecision =
  | { action: "save"; text: string }
  | { action: "clear" }
  | { action: "reject"; status: number; error: string };

export function decideNoteSave(input: {
  note: unknown;
  lessonExists: boolean;
  deletedByAdmin: boolean;
}): NoteSaveDecision {
  if (!input.lessonExists) {
    return { action: "reject", status: 404, error: "Aula não encontrada para anotar." };
  }
  if (input.deletedByAdmin) {
    return {
      action: "reject",
      status: 403,
      error: "Esta anotação foi excluída por um administrador e não pode mais ser editada.",
    };
  }
  const normalized = normalizeLessonText(input.note, "A anotação");
  if (!normalized.ok) return { action: "reject", status: 400, error: normalized.error };
  if (!normalized.filled) return { action: "clear" };
  return { action: "save", text: normalized.text };
}

/** Linha legada vazia (salva antes da limpeza real) não é anotação. */
export function isVisibleNote(note: { note: string; deletedByAdminAt: unknown }): boolean {
  return Boolean(note.deletedByAdminAt) || note.note.trim().length > 0;
}

/**
 * Anexa a linha de vocabulário sem duplicar e sem passar do limite.
 * Retorna null quando não há o que gravar (já estava lá ou estourou).
 */
export function appendVocabularyLine(current: string, line: string, max = 10000): string | null {
  const cleanLine = line.trim();
  if (!cleanLine) return null;
  const base = current.trim();
  if (base.split("\n").some((existing) => existing.trim() === cleanLine)) return null;
  const next = base ? `${base}\n${cleanLine}` : cleanLine;
  return next.length > max ? null : next;
}

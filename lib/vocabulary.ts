/**
 * Vocabulário salvo + flashcard simples (Fase 2, sem migração).
 *
 * A lista vive no aparelho do aluno (localStorage) e, na aula, também é
 * anexada à anotação existente da aula (tabela lessonNotes) quando o
 * aluno salva por lá. Sem API paga, sem tabela nova: se um dia houver
 * migração própria, este formato vira a fonte de importação.
 */

export type VocabularyItem = {
  word: string;
  translationPt?: string;
  definition?: string;
  /** Frase de origem onde a palavra foi tocada (curta). */
  sentence?: string;
  savedAt: string;
  /** Próxima revisão (ISO). Revisão simples: hoje → amanhã → semana. */
  dueAt: string;
  reviews: number;
};

export const VOCABULARY_STORAGE_KEY = "anderson-vocabulario-v1";
const DAY_MS = 24 * 60 * 60 * 1000;

export function parseVocabulary(raw: string | null | undefined): VocabularyItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is VocabularyItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as VocabularyItem).word === "string" &&
        typeof (item as VocabularyItem).savedAt === "string" &&
        typeof (item as VocabularyItem).dueAt === "string",
    );
  } catch {
    return [];
  }
}

/** Salva (ou atualiza) uma palavra; revisão inicial é hoje mesmo. */
export function upsertVocabulary(
  items: VocabularyItem[],
  input: Omit<VocabularyItem, "savedAt" | "dueAt" | "reviews">,
  now = new Date(),
): VocabularyItem[] {
  const word = input.word.trim().toLocaleLowerCase("en-US");
  if (!word) return items;
  const existing = items.find((item) => item.word === word);
  const next: VocabularyItem = {
    word,
    translationPt: input.translationPt?.trim() || existing?.translationPt,
    definition: input.definition?.trim() || existing?.definition,
    sentence: input.sentence?.trim().slice(0, 240) || existing?.sentence,
    savedAt: existing?.savedAt ?? now.toISOString(),
    dueAt: existing?.dueAt ?? now.toISOString(),
    reviews: existing?.reviews ?? 0,
  };
  return [next, ...items.filter((item) => item.word !== word)];
}

export function removeVocabulary(items: VocabularyItem[], word: string): VocabularyItem[] {
  return items.filter((item) => item.word !== word);
}

/**
 * Revisão simples: "ainda não" volta amanhã; "já sei" vai para daqui a
 * uma semana (depois de já ter revisado, duas semanas).
 */
export function reviewVocabulary(
  items: VocabularyItem[],
  word: string,
  known: boolean,
  now = new Date(),
): VocabularyItem[] {
  return items.map((item) => {
    if (item.word !== word) return item;
    const days = known ? (item.reviews >= 1 ? 14 : 7) : 1;
    return {
      ...item,
      reviews: item.reviews + 1,
      dueAt: new Date(now.getTime() + days * DAY_MS).toISOString(),
    };
  });
}

export function dueVocabulary(items: VocabularyItem[], now = new Date()): VocabularyItem[] {
  return items
    .filter((item) => new Date(item.dueAt).getTime() <= now.getTime())
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

export function dueLabel(item: VocabularyItem, now = new Date()): string {
  const diffDays = Math.ceil((new Date(item.dueAt).getTime() - now.getTime()) / DAY_MS);
  if (diffDays <= 0) return "revisar hoje";
  if (diffDays === 1) return "revisar amanhã";
  return `revisar em ${diffDays} dias`;
}

/** Exportação simples (TSV, abre em planilha/Anki): palavra, PT, definição, frase. */
export function exportVocabulary(items: VocabularyItem[]): string {
  const clean = (value?: string) => (value ?? "").replace(/[\t\r\n]+/g, " ").trim();
  return [
    "palavra\tportugues\tdefinicao\tfrase",
    ...items.map((item) =>
      [item.word, clean(item.translationPt), clean(item.definition), clean(item.sentence)].join("\t"),
    ),
  ].join("\n");
}

/** Linha para anexar à anotação existente da aula. */
export function vocabularyNoteLine(item: {
  word: string;
  translationPt?: string;
  definition?: string;
  sentence?: string;
}): string {
  const parts = [`Vocabulário: ${item.word}`];
  if (item.translationPt) parts.push(`= ${item.translationPt}`);
  if (item.definition) parts.push(`— ${item.definition}`);
  if (item.sentence) parts.push(`(frase: “${item.sentence}”)`);
  return parts.join(" ");
}

export function loadVocabulary(): VocabularyItem[] {
  if (typeof window === "undefined") return [];
  try {
    return parseVocabulary(window.localStorage.getItem(VOCABULARY_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function storeVocabulary(items: VocabularyItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VOCABULARY_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Aparelho sem espaço/permissão: a lista segue em memória na tela.
  }
}

/**
 * Vocabulário salvo + flashcard simples.
 *
 * A lista sincroniza com a conta no servidor (/api/vocabulary, tabela
 * user_vocabulary — migração 0099) e o aparelho guarda reserva
 * (localStorage) para funcionar sem rede e enquanto a tabela não é
 * ativada. Na aula, salvar também anexa à anotação da aula.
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

/** Teto da lista sincronizada com o servidor (protege a conta e o A14). */
export const VOCABULARY_MAX_ITEMS = 500;

function cleanField(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const clean = value.trim().slice(0, max);
  return clean || undefined;
}

/** Valida um item vindo do cliente/servidor; null = descartar. */
export function normalizeVocabularyItem(raw: unknown): VocabularyItem | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Partial<VocabularyItem>;
  const word = typeof item.word === "string" ? item.word.trim().toLocaleLowerCase("en-US").slice(0, 80) : "";
  if (!word) return null;
  const savedAt = typeof item.savedAt === "string" && !Number.isNaN(Date.parse(item.savedAt)) ? item.savedAt : new Date().toISOString();
  const dueAt = typeof item.dueAt === "string" && !Number.isNaN(Date.parse(item.dueAt)) ? item.dueAt : savedAt;
  const reviews = Number.isInteger(item.reviews) && (item.reviews as number) >= 0 ? Math.min(item.reviews as number, 10000) : 0;
  return {
    word,
    translationPt: cleanField(item.translationPt, 200),
    definition: cleanField(item.definition, 1000),
    sentence: cleanField(item.sentence, 240),
    savedAt,
    dueAt,
    reviews,
  };
}

export function normalizeVocabularyList(raw: unknown): VocabularyItem[] {
  if (!Array.isArray(raw)) return [];
  const byWord = new Map<string, VocabularyItem>();
  for (const entry of raw.slice(0, VOCABULARY_MAX_ITEMS)) {
    const item = normalizeVocabularyItem(entry);
    if (item && !byWord.has(item.word)) byWord.set(item.word, item);
  }
  return [...byWord.values()];
}

/**
 * Junta aparelho + servidor sem perder palavra: por palavra vence quem
 * revisou mais (depois, revisão mais distante); campos vazios herdam.
 */
export function mergeVocabulary(a: VocabularyItem[], b: VocabularyItem[]): VocabularyItem[] {
  const byWord = new Map<string, VocabularyItem>();
  for (const item of [...a, ...b]) {
    const existing = byWord.get(item.word);
    if (!existing) {
      byWord.set(item.word, item);
      continue;
    }
    const winner =
      item.reviews > existing.reviews ||
      (item.reviews === existing.reviews && item.dueAt > existing.dueAt)
        ? item
        : existing;
    const loser = winner === item ? existing : item;
    byWord.set(item.word, {
      ...winner,
      translationPt: winner.translationPt || loser.translationPt,
      definition: winner.definition || loser.definition,
      sentence: winner.sentence || loser.sentence,
      savedAt: winner.savedAt < loser.savedAt ? winner.savedAt : loser.savedAt,
    });
  }
  return [...byWord.values()]
    .sort((x, y) => y.savedAt.localeCompare(x.savedAt))
    .slice(0, VOCABULARY_MAX_ITEMS);
}

/** Edita tradução/definição de uma palavra já salva. */
export function editVocabulary(
  items: VocabularyItem[],
  word: string,
  patch: { translationPt?: string; definition?: string },
): VocabularyItem[] {
  return items.map((item) =>
    item.word === word
      ? {
          ...item,
          translationPt: cleanField(patch.translationPt, 200),
          definition: cleanField(patch.definition, 1000),
        }
      : item,
  );
}

/**
 * Sincroniza com o servidor (best-effort): devolve a lista do servidor
 * já juntada, ou null se o servidor ainda não tem a tabela/sem rede —
 * nesse caso a lista do aparelho continua valendo, sem erro na tela.
 */
export async function syncVocabularyWithServer(
  local: VocabularyItem[],
  removedWords: string[] = [],
): Promise<VocabularyItem[] | null> {
  try {
    const response = await fetch("/api/vocabulary", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: local, removedWords }),
    });
    if (!response.ok) return null;
    const data = await response.json().catch(() => null);
    if (!data || !Array.isArray(data.items)) return null;
    return mergeVocabulary(local, normalizeVocabularyList(data.items));
  } catch {
    return null;
  }
}

export async function deleteVocabularyOnServer(word: string): Promise<void> {
  try {
    await fetch(`/api/vocabulary?word=${encodeURIComponent(word)}`, { method: "DELETE" });
  } catch {
    // Sem servidor, a remoção fica no aparelho e a próxima sincronização
    // não traz a palavra de volta se ela também saiu da lista local.
  }
}

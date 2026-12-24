/**
 * Palavra clicável: dicionário + pronúncia + sinônimos (23/12/2026).
 *
 * Fontes gratuitas, sem chave, chamadas só pelo servidor e só com a
 * palavra consultada (nunca texto do aluno):
 * - Free Dictionary API (dados do Wiktionary, CC BY-SA 3.0 — crédito na UI)
 * - Datamuse (sinônimos/antônimos; chave gratuita passa a ser exigida em
 *   01/02/2027 segundo o provedor — até lá, sem chave)
 * Cache forte por palavra + timeout + fallback: se uma fonte falhar, a
 * outra ainda responde; a pronúncia cai para Web Speech no navegador.
 */

export type WordMeaning = {
  partOfSpeech: string;
  definitions: { definition: string; example?: string }[];
  synonyms: string[];
  antonyms: string[];
};

export type WordLookup = {
  word: string;
  phonetic?: string;
  audioUrl?: string;
  meanings: WordMeaning[];
  synonyms: string[];
  antonyms: string[];
  /** Crédito obrigatório da licença dos dados do dicionário. */
  credit: string;
};

export const WORD_LOOKUP_CREDIT =
  "Definições: Wiktionary (CC BY-SA 3.0). Sinônimos: Datamuse.";

const WORD_PATTERN = /^[a-z][a-z'-]{0,40}$/;

/** Normaliza a palavra clicada/digitada; null se não for palavra inglesa simples. */
export function normalizeWord(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const word = raw
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/^[^a-z]+|[^a-z'-]+$/g, "")
    .replace(/['-]+$/g, "");
  return WORD_PATTERN.test(word) ? word : null;
}

type DictionaryEntry = {
  word?: string;
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
  meanings?: {
    partOfSpeech?: string;
    definitions?: { definition?: string; example?: string }[];
    synonyms?: string[];
    antonyms?: string[];
  }[];
};

function cleanList(values: unknown, limit: number): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const item = value.trim().toLocaleLowerCase("en-US");
    if (!item || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

/** Converte a resposta crua da Free Dictionary API no formato da UI. */
export function parseDictionaryResponse(
  payload: unknown,
  word: string,
): Omit<WordLookup, "synonyms" | "antonyms" | "credit"> | null {
  if (!Array.isArray(payload) || payload.length === 0) return null;
  const entry = payload[0] as DictionaryEntry;
  const meanings: WordMeaning[] = (entry.meanings ?? [])
    .map((meaning) => ({
      partOfSpeech: meaning.partOfSpeech?.trim() || "word",
      definitions: (meaning.definitions ?? [])
        .filter((d) => typeof d.definition === "string" && d.definition.trim())
        .slice(0, 3)
        .map((d) => ({
          definition: d.definition!.trim(),
          example: d.example?.trim() || undefined,
        })),
      synonyms: cleanList(meaning.synonyms, 8),
      antonyms: cleanList(meaning.antonyms, 8),
    }))
    .filter((meaning) => meaning.definitions.length > 0)
    .slice(0, 4);
  if (meanings.length === 0) return null;

  const phonetics = entry.phonetics ?? [];
  const phonetic =
    entry.phonetic?.trim() ||
    phonetics.find((p) => p.text?.trim())?.text?.trim() ||
    undefined;
  const audio = phonetics.find((p) => p.audio?.trim())?.audio?.trim();
  const audioUrl = audio
    ? audio.startsWith("//")
      ? `https:${audio}`
      : audio
    : undefined;

  return { word, phonetic, audioUrl, meanings };
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Fallback oficial do Wiktionary quando a Free Dictionary API falha
 * (observado a partir da Vercel em 23/12/2026). Mesma licença CC BY-SA;
 * sem IPA/áudio — a pronúncia cai para Web Speech no navegador.
 */
export function parseWiktionaryResponse(
  payload: unknown,
  word: string,
): Omit<WordLookup, "synonyms" | "antonyms" | "credit"> | null {
  if (!payload || typeof payload !== "object") return null;
  const entries = (payload as { en?: unknown }).en;
  if (!Array.isArray(entries)) return null;
  const meanings: WordMeaning[] = entries
    .map((entry) => {
      const item = entry as {
        partOfSpeech?: string;
        definitions?: { definition?: string; examples?: string[] }[];
      };
      return {
        partOfSpeech: (item.partOfSpeech?.trim() || "word").toLocaleLowerCase("en-US"),
        definitions: (item.definitions ?? [])
          .map((d) => ({
            definition: d.definition ? stripHtml(d.definition) : "",
            example: d.examples?.[0] ? stripHtml(d.examples[0]) : undefined,
          }))
          .filter((d) => d.definition)
          .slice(0, 3),
        synonyms: [],
        antonyms: [],
      };
    })
    .filter((meaning) => meaning.definitions.length > 0)
    .slice(0, 4);
  return meanings.length > 0 ? { word, meanings } : null;
}

/** Converte a resposta do Datamuse (lista {word, score}) em palavras limpas. */
export function parseDatamuseResponse(payload: unknown, limit = 10): string[] {
  if (!Array.isArray(payload)) return [];
  return cleanList(
    payload.map((item) =>
      item && typeof item === "object" ? (item as { word?: unknown }).word : null,
    ),
    limit,
  );
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; value: WordLookup }>();

async function fetchJson(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      headers: {
        accept: "application/json",
        "user-agent":
          "AndersonPalafozSite/1.0 (https://andersonpalafoz.vercel.app; palavra clicavel)",
      },
      // Cache também na borda do Next quando disponível.
      next: { revalidate: 86400 },
    } as RequestInit);
    if (!res.ok) return null;
    return (await res.json()) as unknown;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export type WordLookupOptions = {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  now?: () => number;
};

/**
 * Consulta a palavra nas duas fontes em paralelo. Retorna null só quando
 * nenhuma fonte traz nada (palavra inexistente ou fontes fora do ar).
 */
export async function lookupWord(
  rawWord: string,
  options: WordLookupOptions = {},
): Promise<WordLookup | null> {
  const word = normalizeWord(rawWord);
  if (!word) return null;
  const now = options.now ?? Date.now;
  const cached = cache.get(word);
  if (cached && now() - cached.at < CACHE_TTL_MS) return cached.value;

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 4000;
  const encoded = encodeURIComponent(word);
  const [dictionaryPayload, synonymsPayload, antonymsPayload] =
    await Promise.all([
      fetchJson(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encoded}`,
        fetchImpl,
        timeoutMs,
      ),
      fetchJson(
        `https://api.datamuse.com/words?rel_syn=${encoded}&max=10`,
        fetchImpl,
        timeoutMs,
      ),
      fetchJson(
        `https://api.datamuse.com/words?rel_ant=${encoded}&max=10`,
        fetchImpl,
        timeoutMs,
      ),
    ]);

  let dictionary = parseDictionaryResponse(dictionaryPayload, word);
  if (!dictionary) {
    const wiktionaryPayload = await fetchJson(
      `https://en.wiktionary.org/api/rest_v1/page/definition/${encoded}`,
      fetchImpl,
      timeoutMs,
    );
    dictionary = parseWiktionaryResponse(wiktionaryPayload, word);
  }
  const synonyms = cleanList(
    [
      ...parseDatamuseResponse(synonymsPayload),
      ...(dictionary?.meanings.flatMap((m) => m.synonyms) ?? []),
    ],
    10,
  ).filter((item) => item !== word);
  const antonyms = cleanList(
    [
      ...parseDatamuseResponse(antonymsPayload),
      ...(dictionary?.meanings.flatMap((m) => m.antonyms) ?? []),
    ],
    10,
  ).filter((item) => item !== word);

  if (!dictionary && synonyms.length === 0 && antonyms.length === 0) {
    return null;
  }

  const value: WordLookup = {
    word,
    phonetic: dictionary?.phonetic,
    audioUrl: dictionary?.audioUrl,
    meanings: dictionary?.meanings ?? [],
    synonyms,
    antonyms,
    credit: WORD_LOOKUP_CREDIT,
  };
  cache.set(word, { at: now(), value });
  return value;
}

/** Só para testes: limpa o cache em memória. */
export function clearWordLookupCache(): void {
  cache.clear();
}

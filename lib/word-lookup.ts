/**
 * Palavra clicável: dicionário + pronúncia + sinônimos (23/12/2026).
 *
 * Fontes gratuitas, sem chave, chamadas só pelo servidor e só com a
 * palavra consultada (nunca texto do aluno):
 * - Free Dictionary API (dados do Wiktionary, CC BY-SA 3.0 — crédito na UI)
 * - OpenDictionary v2 (mesmo formato/dados Wiktionary CC BY-SA, sem chave):
 *   reserva do dicionário quando a Free Dictionary API falha, antes do
 *   Wiktionary oficial (que não traz sinônimos/antônimos por significado)
 * - Datamuse (sinônimos/antônimos; chave gratuita passa a ser exigida em
 *   01/02/2027 segundo o provedor — até lá, sem chave)
 * - ConceptNet (CC BY-SA 4.0, sem chave): reserva de sinônimos/antônimos
 *   consultada só quando o Datamuse falha (ex.: 401 por falta de chave)
 *   ou volta vazio — nunca em paralelo com ele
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
  /** Tradução curta para português (apoio ao iniciante); ausente se a fonte falhar. */
  translationPt?: string;
  meanings: WordMeaning[];
  synonyms: string[];
  antonyms: string[];
  /** Crédito obrigatório da licença dos dados do dicionário. */
  credit: string;
};

export const WORD_LOOKUP_CREDIT =
  "Definições: Wiktionary (CC BY-SA), via Free Dictionary API ou OpenDictionary. Sinônimos e antônimos: Datamuse ou, como reserva, ConceptNet (CC BY-SA 4.0). Tradução PT: MyMemory (memória de tradução gratuita).";

/**
 * Palavra claramente em português (acentuada ou função gramatical comum):
 * a palavra clicável ignora com mensagem gentil, sem disparar consulta.
 * Palavras iguais nos dois idiomas (ex.: "a", "no") não entram na lista
 * para não bloquear o inglês da aula.
 */
const PORTUGUESE_WORDS = new Set([
  "você", "voce", "não", "nao", "também", "tambem", "então", "entao",
  "porque", "quando", "onde", "como", "para", "pelo", "pela", "pelos",
  "pelas", "uma", "uns", "umas", "dos", "das", "aos", "nas", "nos",
  "que", "com", "sem", "mais", "muito", "muita", "sobre", "entre",
  "depois", "antes", "agora", "hoje", "ontem", "amanhã", "amanha",
  "aula", "aluno", "aluna", "professor", "professora", "texto",
  "palavra", "frase", "exercício", "exercicio", "resposta", "pergunta",
  "obrigado", "obrigada", "por", "favor", "está", "esta", "estão",
  "são", "sao", "foi", "era", "ser", "ter", "fazer", "pode", "quer",
]);

export function looksPortuguese(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const word = raw.trim().toLocaleLowerCase("pt-BR").replace(/^[^a-zà-ÿ]+|[^a-zà-ÿ'-]+$/g, "");
  if (!word) return false;
  if (/[à-ÿ]/.test(word)) return true;
  return PORTUGUESE_WORDS.has(word);
}

export const PORTUGUESE_WORD_MESSAGE =
  "Essa palavra parece português — a palavra clicável funciona nas palavras em inglês do texto.";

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

type ConceptNetNode = {
  "@id"?: string;
  label?: string;
  language?: string;
};

/**
 * Reserva gratuita do Datamuse: converte as edges do ConceptNet
 * (JSON-LD, CC BY-SA 4.0, sem chave) em palavras limpas em inglês.
 * A relação é simétrica, então a palavra consultada pode estar em
 * start ou em end — vale sempre o outro lado. Só entra nó em inglês
 * (language "en" ou @id /c/en/...), sem a própria palavra, sem
 * duplicar; maior weight primeiro.
 */
export function parseConceptNetResponse(
  payload: unknown,
  word: string,
  limit = 10,
): string[] {
  if (!payload || typeof payload !== "object") return [];
  const edges = (payload as { edges?: unknown }).edges;
  if (!Array.isArray(edges)) return [];
  const candidates = edges
    .map((edge) => {
      if (!edge || typeof edge !== "object") return null;
      const { start, end, weight } = edge as {
        start?: ConceptNetNode;
        end?: ConceptNetNode;
        weight?: unknown;
      };
      const isWord = (node?: ConceptNetNode) =>
        node?.label?.trim().toLocaleLowerCase("en-US").replace(/_/g, " ") ===
        word;
      const other = isWord(start) ? end : isWord(end) ? start : null;
      if (!other || typeof other.label !== "string") return null;
      const language =
        other.language ??
        (other["@id"]?.startsWith("/c/en/") ? "en" : undefined);
      if (language !== "en") return null;
      const label = other.label
        .trim()
        .toLocaleLowerCase("en-US")
        .replace(/_/g, " ")
        .replace(/\s+/g, " ");
      if (!/^[a-z][a-z' -]*$/.test(label) || label === word) return null;
      return {
        label,
        weight: typeof weight === "number" ? weight : 0,
      };
    })
    .filter((item): item is { label: string; weight: number } => item !== null)
    .sort((a, b) => b.weight - a.weight);
  return cleanList(
    candidates.map((item) => item.label),
    limit,
  );
}

/**
 * Tradução PT curta da resposta do MyMemory (gratuito, sem chave, só a
 * palavra é enviada). Mantém só a primeira opção, curta, para iniciante.
 * Fallback: null quando a fonte falha ou devolve a própria palavra.
 */
export function parseMyMemoryResponse(payload: unknown, word: string): string | null {
  if (!payload || typeof payload !== "object") return null;
  const data = (payload as { responseData?: { translatedText?: unknown } }).responseData;
  const raw = typeof data?.translatedText === "string" ? data.translatedText.trim() : "";
  if (!raw) return null;
  const first = raw.split(/[;|/]/)[0].trim().replace(/\s+/g, " ");
  if (!first || first.length > 60) return null;
  if (first.toLocaleLowerCase("pt-BR") === word.toLocaleLowerCase("en-US")) return null;
  if (/mymemory|quota|invalid/i.test(first)) return null;
  return first;
}

const CONTEXT_STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "to", "of", "in", "on",
  "at", "and", "or", "but", "i", "you", "he", "she", "it", "we", "they",
  "my", "your", "his", "her", "this", "that", "with", "for", "from",
]);

/**
 * Sentido principal primeiro: reordena significados/definições pela
 * sobreposição de palavras com a frase onde a palavra foi tocada.
 * A frase fica no nosso servidor — nunca é enviada às fontes externas.
 * Sem contexto, mantém a ordem do dicionário (sentido mais comum).
 */
export function rankMeaningsByContext(
  meanings: WordMeaning[],
  context: string | null | undefined,
  word: string,
): WordMeaning[] {
  const contextWords = new Set(
    (context ?? "")
      .toLocaleLowerCase("en-US")
      .split(/[^a-z'-]+/)
      .filter((w) => w.length > 2 && w !== word && !CONTEXT_STOPWORDS.has(w)),
  );
  if (contextWords.size === 0) return meanings;
  const score = (text: string) =>
    text
      .toLocaleLowerCase("en-US")
      .split(/[^a-z'-]+/)
      .reduce((sum, w) => sum + (contextWords.has(w) ? 1 : 0), 0);
  return meanings
    .map((meaning, index) => {
      const definitions = [...meaning.definitions].sort(
        (a, b) => score(`${b.definition} ${b.example ?? ""}`) - score(`${a.definition} ${a.example ?? ""}`),
      );
      const best = Math.max(0, ...definitions.map((d) => score(`${d.definition} ${d.example ?? ""}`)));
      return { meaning: { ...meaning, definitions }, best, index };
    })
    .sort((a, b) => b.best - a.best || a.index - b.index)
    .map((item) => item.meaning);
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
  /** Frase curta do exercício p/ escolher o sentido; nunca sai do servidor. */
  context?: string | null;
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
  if (cached && now() - cached.at < CACHE_TTL_MS) {
    return options.context
      ? { ...cached.value, meanings: rankMeaningsByContext(cached.value.meanings, options.context, word) }
      : cached.value;
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 4000;
  const encoded = encodeURIComponent(word);
  const [dictionaryPayload, synonymsPayload, antonymsPayload, translationPayload] =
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
      // Só a palavra vai ao MyMemory (tradução PT curta, gratuita, sem chave).
      fetchJson(
        `https://api.mymemory.translated.net/get?q=${encoded}&langpair=en|pt-BR`,
        fetchImpl,
        timeoutMs,
      ),
    ]);

  let dictionary = parseDictionaryResponse(dictionaryPayload, word);
  if (!dictionary) {
    // Reserva sem chave, mesmo formato (inclui sinônimos/antônimos por
    // significado): OpenDictionary v2 antes do Wiktionary oficial.
    const openDictionaryPayload = await fetchJson(
      `https://api.opendictionary.dev/api/v2/entries/en/${encoded}`,
      fetchImpl,
      timeoutMs,
    );
    dictionary = parseDictionaryResponse(openDictionaryPayload, word);
  }
  if (!dictionary) {
    const wiktionaryPayload = await fetchJson(
      `https://en.wiktionary.org/api/rest_v1/page/definition/${encoded}`,
      fetchImpl,
      timeoutMs,
    );
    dictionary = parseWiktionaryResponse(wiktionaryPayload, word);
  }
  const datamuseSynonyms = parseDatamuseResponse(synonymsPayload);
  const datamuseAntonyms = parseDatamuseResponse(antonymsPayload);
  // Reserva do Datamuse (ex.: 401 quando a chave passar a ser exigida,
  // ou resposta vazia): ConceptNet gratuito sem chave, só a palavra
  // sai do servidor e só para a relação que o Datamuse não cobriu.
  const [conceptNetSynonyms, conceptNetAntonyms] = await Promise.all([
    datamuseSynonyms.length === 0
      ? fetchJson(
          `https://api.conceptnet.io/query?node=/c/en/${encoded}&rel=/r/Synonym&limit=50`,
          fetchImpl,
          timeoutMs,
        ).then((payload) => parseConceptNetResponse(payload, word))
      : Promise.resolve<string[]>([]),
    datamuseAntonyms.length === 0
      ? fetchJson(
          `https://api.conceptnet.io/query?node=/c/en/${encoded}&rel=/r/Antonym&limit=50`,
          fetchImpl,
          timeoutMs,
        ).then((payload) => parseConceptNetResponse(payload, word))
      : Promise.resolve<string[]>([]),
  ]);
  const synonyms = cleanList(
    [
      ...datamuseSynonyms,
      ...conceptNetSynonyms,
      ...(dictionary?.meanings.flatMap((m) => m.synonyms) ?? []),
    ],
    10,
  ).filter((item) => item !== word);
  const antonyms = cleanList(
    [
      ...datamuseAntonyms,
      ...conceptNetAntonyms,
      ...(dictionary?.meanings.flatMap((m) => m.antonyms) ?? []),
    ],
    10,
  ).filter((item) => item !== word);

  if (
    !dictionary &&
    synonyms.length === 0 &&
    antonyms.length === 0 &&
    !parseMyMemoryResponse(translationPayload, word)
  ) {
    return null;
  }

  const value: WordLookup = {
    word,
    phonetic: dictionary?.phonetic,
    audioUrl: dictionary?.audioUrl,
    translationPt: parseMyMemoryResponse(translationPayload, word) ?? undefined,
    meanings: dictionary?.meanings ?? [],
    synonyms,
    antonyms,
    credit: WORD_LOOKUP_CREDIT,
  };
  cache.set(word, { at: now(), value });
  return options.context
    ? { ...value, meanings: rankMeaningsByContext(value.meanings, options.context, word) }
    : value;
}

/** Só para testes: limpa o cache em memória. */
export function clearWordLookupCache(): void {
  cache.clear();
}

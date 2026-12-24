/**
 * Dicionário sem chave: Open Dictionary API (Wiktionary, CC BY-SA 4.0)
 * como primária e Free Dictionary API (CC BY-SA 3.0) como fallback.
 * Só a palavra sai do servidor. Crédito obrigatório vai no payload.
 * Áudio de pronúncia é só referência servida pela fonte: mostrar a
 * fonte junto ao botão de ouvir, nunca baixar nem redistribuir o
 * arquivo.
 */
import { fetchJsonCached, cleanText, safeUrl } from "./http.ts";
import { keylessEnabled, type Env } from "./config.ts";

export const DICTIONARY_CREDIT =
  "Definições: Wiktionary (CC BY-SA), via Open Dictionary API / Free Dictionary API.";

export function normalizeWord(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const word = raw.trim().toLocaleLowerCase("en-US")
    .replace(/^[^a-z]+|[^a-z'-]+$/g, "").replace(/['-]+$/g, "");
  return /^[a-z][a-z'-]{0,40}$/.test(word) ? word : null;
}

export type DictionaryResult = {
  word: string;
  phonetic?: string;
  audioUrl?: string;
  meanings: { partOfSpeech: string; definitions: string[]; example?: string }[];
  credit: string;
  source: "opendictionary" | "dictionaryapi";
};

export function parseDictionaryPayload(
  payload: unknown, word: string, source: DictionaryResult["source"],
): DictionaryResult | null {
  if (!Array.isArray(payload) || payload.length === 0) return null;
  const entry = payload[0] as Record<string, any>;
  const meanings = (Array.isArray(entry.meanings) ? entry.meanings : [])
    .map((m: any) => ({
      partOfSpeech: cleanText(m?.partOfSpeech, 40) || "word",
      definitions: (Array.isArray(m?.definitions) ? m.definitions : [])
        .map((d: any) => cleanText(d?.definition, 400)).filter(Boolean).slice(0, 3),
      example: cleanText(
        (Array.isArray(m?.definitions) ? m.definitions : [])
          .find((d: any) => d?.example)?.example, 300) || undefined,
    }))
    .filter((m: any) => m.definitions.length > 0).slice(0, 4);
  if (meanings.length === 0) return null;
  const phonetics = Array.isArray(entry.phonetics) ? entry.phonetics : [];
  const audio = phonetics.find((p: any) => p?.audio)?.audio;
  return {
    word,
    phonetic: cleanText(entry.phonetic, 60) ||
      cleanText(phonetics.find((p: any) => p?.text)?.text, 60) || undefined,
    audioUrl: safeUrl(audio, ["api.dictionaryapi.dev", "api.opendictionary.dev",
      "upload.wikimedia.org", "commons.wikimedia.org"]) ?? undefined,
    meanings, credit: DICTIONARY_CREDIT, source,
  };
}

export async function lookupDictionary(
  rawWord: string,
  opts: { fetchImpl?: typeof fetch; env?: Env } = {},
): Promise<DictionaryResult | null> {
  const word = normalizeWord(rawWord);
  if (!word || !keylessEnabled(opts.env)) return null;
  const encoded = encodeURIComponent(word);
  const ttlMs = 7 * 24 * 3600_000;
  const primary = await fetchJsonCached(
    `https://api.opendictionary.dev/api/v2/entries/en/${encoded}`,
    { ttlMs, fetchImpl: opts.fetchImpl });
  const parsed = parseDictionaryPayload(primary, word, "opendictionary");
  if (parsed) return parsed;
  const fallback = await fetchJsonCached(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encoded}`,
    { ttlMs, fetchImpl: opts.fetchImpl });
  return parseDictionaryPayload(fallback, word, "dictionaryapi");
}

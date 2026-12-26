/**
 * Fase 6 — enriquecimento gratuito, sem cadastro e sem cartão.
 *
 * Quiz cultural (Open Trivia Database, CC BY-SA), frase do dia (Tatoeba,
 * CC BY) e imagens (Wikimedia Commons, licença guardada por imagem).
 * Toda fonte externa tem timeout, cache em memória e fallback honesto:
 * se a API cair ou o limite grátis acabar, o recurso degrada com aviso —
 * nunca cobra, nunca quebra a página. Analytics/anti-spam/e-mail/agenda
 * (Umami/Turnstile/Resend/Cal.com) NÃO são cadastrados aqui: dependem de
 * decisão e cadastro de Anderson (D-A1).
 */

const FETCH_TIMEOUT_MS = 4000;
const cache = new Map<string, { at: number; value: unknown }>();

async function cachedJson<T>(key: string, ttlMs: number, url: string): Promise<T | null> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { accept: "application/json" },
    });
    if (!response.ok) return null;
    const value = (await response.json()) as T;
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch {
    return null;
  }
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&eacute;/g, "é")
    .replace(/&rsquo;/g, "’")
    .replace(/&ldquo;|&rdquo;/g, '"');
}

/* ---------------- Quiz cultural (Open Trivia, CC BY-SA) ---------------- */

export type CulturalQuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  category: string;
  source: string;
  license: string;
  sourceUrl?: string;
  licenseUrl?: string;
};

/** Fallback próprio e revisado, usado quando a API gratuita não responde. */
export const FALLBACK_QUIZ: CulturalQuizQuestion = {
  question: "Which city is the capital of England?",
  options: ["London", "Dublin", "Cardiff", "Edinburgh"],
  correctIndex: 0,
  category: "Culture",
  source: "Anderson Palafoz (fallback revisado)",
  license: "Uso no site",
};

export function parseOpenTrivia(payload: unknown): CulturalQuizQuestion | null {
  const results = (payload as { results?: unknown[] })?.results;
  const first = Array.isArray(results) ? (results[0] as Record<string, unknown>) : null;
  if (!first || typeof first.question !== "string" || typeof first.correct_answer !== "string") {
    return null;
  }
  const incorrect = Array.isArray(first.incorrect_answers)
    ? first.incorrect_answers.filter((item): item is string => typeof item === "string")
    : [];
  if (incorrect.length < 1) return null;
  // Ordem determinística pela pergunta: estável entre aluno e conferência.
  const options = [first.correct_answer, ...incorrect].map(decodeHtmlEntities);
  const seed = [...String(first.question)].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const correctIndex = seed % options.length;
  const [correct] = options.splice(0, 1);
  options.splice(correctIndex, 0, correct);
  return {
    question: decodeHtmlEntities(first.question),
    options,
    correctIndex,
    category: typeof first.category === "string" ? decodeHtmlEntities(first.category) : "Culture",
    source: "Open Trivia Database",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://opentdb.com",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  };
}

export async function getCulturalQuiz(): Promise<CulturalQuizQuestion> {
  // BY-SA aprovado expressamente por Anderson em 26/12/2026: atribuição,
  // link da licença e compartilhamento igual exibidos no card.
  const payload = await cachedJson(
    "open-trivia",
    60 * 60 * 1000,
    "https://opentdb.com/api.php?amount=1&type=multiple&category=9",
  );
  return parseOpenTrivia(payload) ?? FALLBACK_QUIZ;
}

/* ---------------- Frase do dia (Tatoeba, CC BY) ---------------- */

export type DailySentence = {
  english: string;
  portuguese: string | null;
  source: string;
  license: string;
};

/** Frases próprias revisadas; a externa só entra com tradução pareada. */
export const FALLBACK_SENTENCES: DailySentence[] = [
  { english: "Practice a little every day.", portuguese: "Pratique um pouco todos os dias.", source: "Anderson Palafoz (fallback revisado)", license: "Uso no site" },
  { english: "Mistakes help you learn.", portuguese: "Os erros ajudam você a aprender.", source: "Anderson Palafoz (fallback revisado)", license: "Uso no site" },
  { english: "Speak slowly and clearly.", portuguese: "Fale devagar e com clareza.", source: "Anderson Palafoz (fallback revisado)", license: "Uso no site" },
];

export function dailySentenceFallback(date = new Date()): DailySentence {
  const day = Math.floor(date.getTime() / 86_400_000);
  return FALLBACK_SENTENCES[day % FALLBACK_SENTENCES.length];
}

export function parseTatoeba(payload: unknown): DailySentence | null {
  const results = (payload as { results?: unknown[] })?.results;
  if (!Array.isArray(results)) return null;
  for (const item of results) {
    const record = item as { text?: unknown; translations?: unknown };
    if (typeof record.text !== "string" || !record.text.trim() || record.text.length > 140) continue;
    const groups = Array.isArray(record.translations) ? record.translations : [];
    const flat = groups.flatMap((group) => (Array.isArray(group) ? group : []));
    const portuguese = flat.find(
      (entry): entry is { text: string } =>
        Boolean(entry) && typeof (entry as { text?: unknown }).text === "string",
    );
    if (!portuguese) continue;
    return {
      english: record.text.trim(),
      portuguese: portuguese.text.trim(),
      source: "Tatoeba",
      license: "CC BY 2.0 FR",
    };
  }
  return null;
}

export async function getDailySentence(): Promise<DailySentence> {
  const payload = await cachedJson(
    "tatoeba-daily",
    12 * 60 * 60 * 1000,
    "https://tatoeba.org/en/api_v0/search?from=eng&to=por&sort=random&limit=5",
  );
  return parseTatoeba(payload) ?? dailySentenceFallback();
}

/* ---------------- Imagens (Wikimedia Commons) ---------------- */

export type LicensedImage = {
  title: string;
  imageUrl: string;
  descriptionUrl: string;
  license: string;
  author: string | null;
};

/** Imagem só entra com licença registrada; sem licença, é descartada. */
export function parseWikimediaImages(payload: unknown): LicensedImage[] {
  const pages = (payload as { query?: { pages?: Record<string, unknown> } })?.query?.pages;
  if (!pages || typeof pages !== "object") return [];
  const images: LicensedImage[] = [];
  for (const page of Object.values(pages)) {
    const record = page as {
      title?: unknown;
      imageinfo?: Array<{
        url?: unknown;
        descriptionurl?: unknown;
        extmetadata?: Record<string, { value?: unknown }>;
      }>;
    };
    const info = record.imageinfo?.[0];
    const license = info?.extmetadata?.LicenseShortName?.value;
    if (
      typeof record.title !== "string" ||
      typeof info?.url !== "string" ||
      typeof info?.descriptionurl !== "string" ||
      typeof license !== "string" ||
      !license.trim()
    ) {
      continue;
    }
    const authorRaw = info.extmetadata?.Artist?.value;
    images.push({
      title: record.title.replace(/^File:/, ""),
      imageUrl: info.url,
      descriptionUrl: info.descriptionurl,
      license: license.trim(),
      author:
        typeof authorRaw === "string"
          ? authorRaw.replace(/<[^>]*>/g, "").trim().slice(0, 120) || null
          : null,
    });
  }
  return images;
}

export async function searchLicensedImages(term: string): Promise<LicensedImage[]> {
  const clean = term.trim().slice(0, 80);
  if (!clean) return [];
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: `filetype:bitmap ${clean}`,
    gsrnamespace: "6",
    gsrlimit: "6",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "640",
  });
  const payload = await cachedJson(
    `wikimedia:${clean.toLowerCase()}`,
    24 * 60 * 60 * 1000,
    `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
  );
  return parseWikimediaImages(payload);
}

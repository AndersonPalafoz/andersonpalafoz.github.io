/**
 * HTTP servidor para APIs gratuitas: allowlist de hosts, timeout, teto de
 * tamanho, cache em memória com stale-fallback e payload mínimo.
 * Nunca envia cookie, Authorization de usuário nem dado pessoal: só o
 * termo consultado (palavra, título, tema) montado pelo adaptador.
 */
export const ALLOWED_HOSTS = new Set([
  "api.opendictionary.dev", "api.dictionaryapi.dev", "api.datamuse.com",
  "api.gdeltproject.org", "api.currentsapi.services",
  "gutendex.com", "openlibrary.org", "covers.openlibrary.org",
  "api.openverse.org", "pixabay.com",
  "api.geoapify.com",
]);

const MAX_BYTES = 1_000_000;
type Entry = { at: number; value: unknown };
const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown | null>>();

export function clearApiCache(): void { cache.clear(); inflight.clear(); }

export type FetchOptions = {
  ttlMs: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
  headers?: Record<string, string>;
};

/** GET JSON cacheado. Em falha, devolve cópia vencida (stale) se existir. */
export async function fetchJsonCached(
  url: string,
  opts: FetchOptions,
): Promise<unknown | null> {
  let parsed: URL;
  try { parsed = new URL(url); } catch { return null; }
  if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {
    return null;
  }
  const now = opts.now ?? Date.now;
  const hit = cache.get(url);
  if (hit && now() - hit.at < opts.ttlMs) return hit.value;
  const pending = inflight.get(url);
  if (pending) return pending;

  const run = (async (): Promise<unknown | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 4000);
    try {
      const res = await (opts.fetchImpl ?? fetch)(url, {
        signal: controller.signal,
        headers: {
          accept: "application/json",
          // Identificação genérica do site, sem contato pessoal.
          "user-agent": "AndersonPalafozSite/1.0 (aulas de ingles; cache servidor)",
          ...opts.headers,
        },
        credentials: "omit",
        redirect: "error",
      });
      if (!res.ok) return hit?.value ?? null;
      const text = await res.text();
      if (text.length > MAX_BYTES) return hit?.value ?? null;
      const value: unknown = JSON.parse(text);
      cache.set(url, { at: now(), value });
      return value;
    } catch {
      return hit?.value ?? null; // fallback: stale melhor que erro
    } finally {
      clearTimeout(timer);
      inflight.delete(url);
    }
  })();
  inflight.set(url, run);
  return run;
}

/** Texto limpo p/ UI: sem HTML, sem controle, truncado. */
export function cleanText(raw: unknown, max = 300): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** URL https de host permitido (ou subdomínio dele); senão null. */
export function safeUrl(raw: unknown, hosts: string[]): string | null {
  if (typeof raw !== "string") return null;
  try {
    const u = new URL(raw.startsWith("//") ? `https:${raw}` : raw);
    if (u.protocol !== "https:") return null;
    const ok = hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
    return ok ? u.toString() : null;
  } catch { return null; }
}

/** Link externo de notícia/livro: https, sem credencial embutida. */
export function safeExternalUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password) return null;
    return u.toString();
  } catch { return null; }
}

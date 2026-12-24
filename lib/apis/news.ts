/**
 * Notícias para leitura em inglês — NUNCA publica sozinho.
 * GDELT DOC 2.0 (sem chave, 1 pedido/5s: aqui cache de 6h + trava de
 * ritmo) é a fonte ligada. Currents exige cadastro/chave: adaptador
 * desligado atrás do gate. Saída é sempre "pendente-revisao": Anderson
 * aprova título/fonte antes de qualquer uso com aluno. Só manchete,
 * fonte, data e link — sem texto da matéria, sem imagem quente.
 */
import { fetchJsonCached, cleanText, safeExternalUrl } from "./http.ts";
import { keylessEnabled, keyedEnabled, providerKey, type Env } from "./config.ts";

export type NewsCandidate = {
  title: string; source: string; publishedAt?: string; url: string;
  status: "pendente-revisao"; provider: "gdelt" | "currents"; credit: string;
};

let lastGdeltAt = 0;
export function resetNewsThrottle(): void { lastGdeltAt = 0; }

export function parseGdelt(payload: unknown): NewsCandidate[] {
  const articles = (payload as any)?.articles;
  if (!Array.isArray(articles)) return [];
  const seen = new Set<string>();
  const out: NewsCandidate[] = [];
  for (const a of articles) {
    const url = safeExternalUrl(a?.url);
    const title = cleanText(a?.title, 200);
    if (!url || !title || seen.has(url)) continue;
    seen.add(url);
    out.push({
      title, url,
      source: cleanText(a?.domain, 80) || "fonte não informada",
      publishedAt: cleanText(a?.seendate, 30) || undefined,
      status: "pendente-revisao", provider: "gdelt",
      credit: "Manchete e link da fonte original, via GDELT Project.",
    });
    if (out.length >= 10) break;
  }
  return out;
}

export function parseCurrents(payload: unknown): NewsCandidate[] {
  const news = (payload as any)?.news;
  if (!Array.isArray(news)) return [];
  return news.slice(0, 10).flatMap((a: any) => {
    const url = safeExternalUrl(a?.url);
    const title = cleanText(a?.title, 200);
    if (!url || !title) return [];
    return [{
      title, url,
      source: cleanText(a?.author, 80) || "fonte não informada",
      publishedAt: cleanText(a?.published, 30) || undefined,
      status: "pendente-revisao" as const, provider: "currents" as const,
      credit: "Manchete e link da fonte original, via Currents API.",
    }];
  });
}

export async function fetchNewsCandidates(
  topic: string,
  opts: { fetchImpl?: typeof fetch; env?: Env; now?: () => number } = {},
): Promise<NewsCandidate[]> {
  const q = cleanText(topic, 60).replace(/[^\p{L}\p{N} .'-]/gu, "");
  if (!q) return [];
  const now = opts.now ?? Date.now;

  if (keyedEnabled("currents", opts.env)) {
    const key = providerKey("currents", opts.env)!;
    const payload = await fetchJsonCached(
      `https://api.currentsapi.services/v1/search?keywords=${encodeURIComponent(q)}` +
      `&language=en&page_size=10`,
      { ttlMs: 6 * 3600_000, fetchImpl: opts.fetchImpl,
        headers: { authorization: key } }); // chave em header, nunca na URL/log
    const parsed = parseCurrents(payload);
    if (parsed.length > 0) return parsed;
  }

  if (!keylessEnabled(opts.env)) return [];
  if (now() - lastGdeltAt < 5000) return []; // ritmo GDELT: 1/5s
  lastGdeltAt = now();
  const payload = await fetchJsonCached(
    `https://api.gdeltproject.org/api/v2/doc/doc?query=` +
    `${encodeURIComponent(`${q} sourcelang:english`)}` +
    `&mode=artlist&format=json&maxrecords=25&sort=datedesc`,
    { ttlMs: 6 * 3600_000, fetchImpl: opts.fetchImpl, timeoutMs: 8000 });
  return parseGdelt(payload);
}

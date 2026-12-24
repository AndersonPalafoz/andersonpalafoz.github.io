/**
 * Livros sem chave: Gutendex (Project Gutenberg, domínio público nos EUA)
 * + Open Library (Internet Archive). Só o termo de busca sai do servidor;
 * cache 7 dias respeita os limites corteses das duas fontes.
 *
 * Capa de livro NÃO é servida (opção zero-risco do registro de mídia):
 * a capa pode ser obra protegida mesmo com o texto em domínio público,
 * então não há coverUrl aqui — só título, autor, ano, link de leitura e
 * crédito da fonte. Capa nunca vira imagem de aprendizagem/adaptada.
 */
import { fetchJsonCached, cleanText, safeUrl, safeExternalUrl } from "./http.ts";
import { keylessEnabled, type Env } from "./config.ts";

export type Book = {
  title: string; authors: string[]; year?: number;
  readUrl?: string; source: string; credit: string;
};

const TTL = 7 * 24 * 3600_000;
const cleanQuery = (q: string) => cleanText(q, 80).replace(/[^\p{L}\p{N} .'-]/gu, "");

export function parseGutendex(payload: unknown): Book[] {
  const results = (payload as any)?.results;
  if (!Array.isArray(results)) return [];
  return results.slice(0, 12).map((b: any): Book => ({
    title: cleanText(b?.title, 160),
    authors: (Array.isArray(b?.authors) ? b.authors : [])
      .map((a: any) => cleanText(a?.name, 80)).filter(Boolean).slice(0, 3),
    readUrl: safeUrl(b?.formats?.["text/html"],
      ["gutenberg.org"]) ?? undefined,
    source: "Project Gutenberg (via Gutendex)",
    credit: "Texto em domínio público nos EUA — confira a lei do seu país.",
  })).filter((b: Book) => b.title);
}

export function parseOpenLibrary(payload: unknown): Book[] {
  const docs = (payload as any)?.docs;
  if (!Array.isArray(docs)) return [];
  return docs.slice(0, 12).map((d: any): Book => ({
    title: cleanText(d?.title, 160),
    authors: (Array.isArray(d?.author_name) ? d.author_name : [])
      .map((a: unknown) => cleanText(a, 80)).filter(Boolean).slice(0, 3),
    year: Number.isInteger(d?.first_publish_year) ? d.first_publish_year : undefined,
    readUrl: typeof d?.key === "string" && /^\/works\/OL\d+W$/.test(d.key)
      ? `https://openlibrary.org${d.key}` : undefined,
    source: "Open Library (Internet Archive)",
    credit: "Metadados: Open Library (Internet Archive).",
  })).filter((b: Book) => b.title);
}

export async function searchBooks(
  query: string,
  opts: { fetchImpl?: typeof fetch; env?: Env } = {},
): Promise<Book[]> {
  const q = cleanQuery(query);
  if (!q || !keylessEnabled(opts.env)) return [];
  const encoded = encodeURIComponent(q);
  const [gutenberg, openLibrary] = await Promise.all([
    fetchJsonCached(`https://gutendex.com/books/?search=${encoded}&languages=en`,
      { ttlMs: TTL, fetchImpl: opts.fetchImpl, timeoutMs: 6000 }),
    fetchJsonCached(
      `https://openlibrary.org/search.json?q=${encoded}&limit=12` +
      `&fields=title,author_name,first_publish_year,key`,
      { ttlMs: TTL, fetchImpl: opts.fetchImpl, timeoutMs: 6000 }),
  ]);
  const seen = new Set<string>();
  return [...parseGutendex(gutenberg), ...parseOpenLibrary(openLibrary)]
    .filter((b) => {
      const key = b.title.toLocaleLowerCase("en-US");
      if (seen.has(key)) return false;
      seen.add(key); return true;
    }).slice(0, 12);
}

export { safeExternalUrl };

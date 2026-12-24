/**
 * Imagens com licença clara e registro completo.
 *
 * Openverse (sem chave): só CC0/PDM/CC BY — NC, ND e BY-SA são
 * descartadas aqui (BY-SA só entra se Anderson aprovar share-alike), e
 * item sem autor, atribuição, página da obra (pageUrl) ou URL da
 * licença (licenseUrl) não passa: sem fonte verificável, sem imagem.
 * Cada resultado carrega checkedAt (data da busca/conferência); o
 * campo why (porquê pedagógico) nasce vazio — sem why preenchido por
 * Anderson/professor, é só candidata de revisão, não imagem de aula.
 *
 * Pixabay exige cadastro/chave e proíbe hotlink permanente: adaptador
 * desligado atrás do gate e, mesmo ligado, parsePixabay devolve só
 * candidatas de revisão (reviewOnly) — a rota não as serve a aluno
 * enquanto não houver download para storage próprio + registro local
 * (autor, página, data, porquê, arquivo local). Sem autor real ou sem
 * página da obra, o item é descartado (nada de autor inventado).
 */
import { fetchJsonCached, cleanText, safeExternalUrl } from "./http.ts";
import { keylessEnabled, keyedEnabled, providerKey, type Env } from "./config.ts";

export type LicensedImage = {
  title: string; imageUrl: string;
  /** Página da obra na fonte: registro verificável, obrigatório. */
  pageUrl: string;
  creator: string; license: string;
  /** URL da licença; obrigatória no Openverse (Pixabay: candidata). */
  licenseUrl?: string;
  attribution: string; provider: "openverse" | "pixabay";
  /** Data ISO (AAAA-MM-DD) da busca/conferência do registro. */
  checkedAt: string;
  /**
   * Porquê pedagógico preenchido por Anderson/professor. Sem why, a
   * imagem é candidata de revisão e não vira imagem de aprendizagem.
   */
  why?: string;
  /** Só revisão interna: nunca servir a aluno (ex.: hotlink Pixabay). */
  reviewOnly?: boolean;
};

const ALLOWED_LICENSES = new Set(["cc0", "pdm", "by"]);

const today = () => new Date().toISOString().slice(0, 10);

export function parseOpenverse(
  payload: unknown,
  checkedAt: string = today(),
): LicensedImage[] {
  const results = (payload as any)?.results;
  if (!Array.isArray(results)) return [];
  const out: LicensedImage[] = [];
  for (const r of results) {
    const license = cleanText(r?.license, 20).toLocaleLowerCase("en-US");
    const imageUrl = safeExternalUrl(r?.url);
    const attribution = cleanText(r?.attribution, 400);
    const creator = cleanText(r?.creator, 100);
    const pageUrl = safeExternalUrl(r?.foreign_landing_url);
    const licenseUrl = safeExternalUrl(r?.license_url);
    if (!ALLOWED_LICENSES.has(license) || !imageUrl) continue;
    if (!attribution || !creator) continue; // sem crédito, sem imagem
    if (!pageUrl || !licenseUrl) continue; // sem registro, sem imagem
    out.push({
      title: cleanText(r?.title, 140) || "Imagem sem título",
      imageUrl, creator, license: license.toUpperCase(),
      pageUrl, licenseUrl,
      attribution, provider: "openverse", checkedAt,
    });
    if (out.length >= 12) break;
  }
  return out;
}

export function parsePixabay(
  payload: unknown,
  checkedAt: string = today(),
): LicensedImage[] {
  const hits = (payload as any)?.hits;
  if (!Array.isArray(hits)) return [];
  return hits.slice(0, 12).flatMap((h: any) => {
    const imageUrl = safeExternalUrl(h?.largeImageURL ?? h?.webformatURL);
    const creator = cleanText(h?.user, 100);
    const pageUrl = safeExternalUrl(h?.pageURL);
    // Sem autor real ou sem página da obra: descarta, sem inventar autor.
    if (!imageUrl || !creator || !pageUrl) return [];
    return [{
      title: cleanText(h?.tags, 140) || "Imagem Pixabay",
      imageUrl, creator, license: "Pixabay Content License",
      pageUrl,
      attribution: `Imagem de ${creator} via Pixabay. Baixar e servir do nosso servidor; não usar hotlink permanente.`,
      provider: "pixabay" as const, checkedAt,
      // Candidata de revisão até baixar + registrar arquivo local.
      reviewOnly: true,
    }];
  });
}

export async function searchImages(
  query: string,
  opts: { fetchImpl?: typeof fetch; env?: Env } = {},
): Promise<LicensedImage[]> {
  const q = cleanText(query, 60).replace(/[^\p{L}\p{N} .'-]/gu, "");
  if (!q) return [];
  if (keylessEnabled(opts.env)) {
    const payload = await fetchJsonCached(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}` +
      `&license_type=commercial,modification&page_size=20&filter_dead=false`,
      { ttlMs: 24 * 3600_000, fetchImpl: opts.fetchImpl, timeoutMs: 6000 });
    const parsed = parseOpenverse(payload);
    if (parsed.length > 0) return parsed;
  }
  if (keyedEnabled("pixabay", opts.env)) {
    const key = providerKey("pixabay", opts.env)!;
    // Chave vai na query porque é o desenho do provedor — por isso a URL
    // nunca é logada nem devolvida ao cliente; só o resultado limpo sai.
    const payload = await fetchJsonCached(
      `https://pixabay.com/api/?key=${encodeURIComponent(key)}` +
      `&q=${encodeURIComponent(q)}&image_type=photo&safesearch=true&per_page=20`,
      { ttlMs: 24 * 3600_000, fetchImpl: opts.fetchImpl });
    // Só candidatas de revisão (reviewOnly): a rota filtra e não serve
    // hotlink Pixabay a aluno.
    return parsePixabay(payload);
  }
  return [];
}

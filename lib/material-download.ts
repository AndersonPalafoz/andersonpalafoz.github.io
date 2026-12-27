import { extractGoogleDriveFileId } from "@/lib/google-drive";

const ALLOWED_ACCEPT = "application/pdf,image/*,audio/*,video/*,application/octet-stream";

/** Teto do proxy de download (por resposta, inclusive parcial via Range). */
export const MATERIAL_PROXY_MAX_BYTES = 100 * 1024 * 1024;
const MAX_REDIRECTS = 5;

export function getMaterialDownloadUrl(fileUrl: string) {
  const driveFileId = extractGoogleDriveFileId(fileUrl);
  if (driveFileId && fileUrl.includes("drive.google.com")) {
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveFileId)}`;
  }
  return fileUrl;
}

function configuredSupabaseHost(): string | null {
  try {
    return process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname.toLowerCase() : null;
  } catch {
    return null;
  }
}

function isIpLiteral(hostname: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(":");
}

/**
 * Allowlist estreita de origem de material (Lote 4, 26/12/2026):
 * - Drive/Docs e o host de download do Google (destino do redirect do Drive);
 * - o host EXATO do projeto Supabase configurado (SUPABASE_URL) — qualquer
 *   outro `*.supabase.co` é recusado, e sem SUPABASE_URL configurada o
 *   Supabase falha fechado;
 * - host de storage explicitamente configurado (GOOGLE_STORAGE_HOST).
 * Sem credenciais na URL, sem porta fora do padrão, sem IP literal/localhost:
 * o proxy nunca vira ferramenta de SSRF para rede interna nem para bucket
 * de terceiros.
 */
export function isAllowedMaterialRemoteUrl(rawUrl: string) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    if (url.port && url.port !== "443") return false;
    const hostname = url.hostname.toLowerCase();
    if (!hostname || hostname === "localhost" || hostname.endsWith(".local") || isIpLiteral(hostname)) return false;
    if (
      hostname === "drive.google.com" ||
      hostname === "docs.google.com" ||
      hostname === "drive.usercontent.google.com"
    ) {
      return true;
    }
    const supabaseHost = configuredSupabaseHost();
    if (supabaseHost && hostname === supabaseHost) return true;
    const configuredHost = process.env.GOOGLE_STORAGE_HOST?.toLowerCase();
    return Boolean(configuredHost && hostname === configuredHost);
  } catch {
    return false;
  }
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/**
 * PDF gratuito já publicado em `public/materiais/` é gravado no banco como
 * caminho local (`/materiais/<arquivo>.pdf`), não como URL remota. Ele não
 * entra na allowlist remota nem afrouxa o SSRF: só nome simples de PDF,
 * sem subpasta, travessia, query ou host embutido.
 */
export function parsePublicMaterialPdfPath(rawUrl: string): string | null {
  const match = rawUrl.match(/^\/materiais\/([a-z0-9][a-z0-9._-]*\.pdf)$/);
  const fileName = match?.[1];
  if (!fileName || fileName.includes("..")) return null;
  return fileName;
}

const PUBLIC_MATERIAL_ORIGIN = "https://andersonpalafoz.vercel.app";

/**
 * Busca o PDF público somente na origem canônica fixa do site. O caminho
 * vem do parser estrito acima e redirect não é seguido: nem o valor do
 * banco nem um redirect podem transformar a prévia em SSRF.
 */
export async function fetchPublicMaterialPdf(
  rawUrl: string,
  init: RequestInit = {},
): Promise<Response> {
  const fileName = parsePublicMaterialPdfPath(rawUrl);
  if (!fileName) {
    throw new Error("A origem deste material não é autorizada para download pelo site.");
  }
  const response = await fetch(
    `${PUBLIC_MATERIAL_ORIGIN}/materiais/${encodeURIComponent(fileName)}`,
    { ...init, redirect: "manual" },
  );
  if (REDIRECT_STATUSES.has(response.status)) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error("O arquivo público redirecionou sem destino válido.");
  }
  return response;
}



/**
 * Fetch com redirect MANUAL: cada salto é resolvido e revalidado contra a
 * allowlist antes de ser seguido. `redirect: "follow"` validava só a URL
 * inicial — um 302 da origem permitida podia apontar para qualquer host.
 */
export async function fetchMaterialRemote(
  rawUrl: string,
  init: RequestInit = {},
): Promise<Response> {
  let current = getMaterialDownloadUrl(rawUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedMaterialRemoteUrl(current)) {
      throw new Error("A origem deste material não é autorizada para download pelo site.");
    }
    const response = await fetch(current, { ...init, redirect: "manual" });
    if (!REDIRECT_STATUSES.has(response.status)) return response;
    const location = response.headers.get("location");
    await response.body?.cancel().catch(() => undefined);
    if (!location || hop === MAX_REDIRECTS) {
      throw new Error("O arquivo redirecionou demais ou sem destino válido.");
    }
    current = new URL(location, current).toString();
  }
  throw new Error("O arquivo redirecionou demais ou sem destino válido.");
}

/**
 * Lê o corpo em fluxo com teto: para de ler e cancela ao passar do limite,
 * em vez de materializar o arquivo inteiro com `arrayBuffer()` antes de
 * medir (arquivo gigante estourava a memória antes da recusa).
 */
export async function readResponseBytesCapped(response: Response, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(response.headers.get("content-length") || 0);
  if (Number.isSafeInteger(declared) && declared > maxBytes) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`Um dos materiais excede o limite de ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }
  if (!response.body) {
    const buffer = new Uint8Array(await response.arrayBuffer());
    if (buffer.byteLength > maxBytes) {
      throw new Error(`Um dos materiais excede o limite de ${Math.round(maxBytes / 1024 / 1024)} MB.`);
    }
    return buffer;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new Error(`Um dos materiais excede o limite de ${Math.round(maxBytes / 1024 / 1024)} MB.`);
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

/** Fluxo com teto para o proxy: aborta a resposta se passar do limite. */
export function capResponseBody(
  body: ReadableStream<Uint8Array> | null,
  maxBytes: number,
): ReadableStream<Uint8Array> | null {
  if (!body) return null;
  let total = 0;
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        total += chunk.byteLength;
        if (total > maxBytes) {
          controller.error(new Error("Arquivo excede o limite de download."));
          return;
        }
        controller.enqueue(chunk);
      },
    }),
  );
}

/**
 * Tipos que podem ser exibidos inline na origem do site. Todo o resto
 * (SVG, HTML, XML, Office, ZIP, octet-stream, tipo inventado pelo upstream)
 * sai como `attachment` + `application/octet-stream`: conteúdo ativo nunca
 * executa na origem da plataforma.
 */
const INLINE_SAFE_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/mp4": "m4a",
  "audio/webm": "webm",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/ogg": "ogv",
};

export function safeMaterialContentType(rawContentType: string | null | undefined): {
  contentType: string;
  disposition: "inline" | "attachment";
  extension: string | null;
} {
  const mime = (rawContentType ?? "").split(";")[0].trim().toLowerCase();
  const extension = INLINE_SAFE_TYPES[mime];
  if (extension) return { contentType: mime, disposition: "inline", extension };
  return { contentType: "application/octet-stream", disposition: "attachment", extension: null };
}

function parseContentRange(value: string | null) {
  const match = value?.match(/^bytes\s+\d+-\d+\/(\d+)$/i);
  const total = match?.[1] ? Number(match[1]) : 0;
  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

export async function estimateMaterialSize(fileUrl: string): Promise<number | null> {
  if (!isAllowedMaterialRemoteUrl(fileUrl)) return null;
  const init = { signal: AbortSignal.timeout(10_000) };

  try {
    const head = await fetchMaterialRemote(fileUrl, { ...init, method: "HEAD", headers: { Accept: ALLOWED_ACCEPT } });
    const headLength = Number(head.headers.get("content-length") || 0);
    await head.body?.cancel().catch(() => undefined);
    if (head.ok && Number.isSafeInteger(headLength) && headLength > 0) return headLength;

    const ranged = await fetchMaterialRemote(fileUrl, {
      ...init,
      headers: { Accept: ALLOWED_ACCEPT, Range: "bytes=0-0" },
    });
    const total = parseContentRange(ranged.headers.get("content-range")) || Number(ranged.headers.get("content-length") || 0) || null;
    await ranged.body?.cancel().catch(() => undefined);
    if (!ranged.ok && ranged.status !== 206) return null;
    return total;
  } catch {
    return null;
  }
}

export async function fetchMaterialBytes(fileUrl: string, maxBytes: number) {
  if (!isAllowedMaterialRemoteUrl(fileUrl)) throw new Error("A origem deste material não é autorizada para exportação.");

  const response = await fetchMaterialRemote(fileUrl, {
    headers: { Accept: ALLOWED_ACCEPT },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`O arquivo respondeu com HTTP ${response.status}.`);
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("text/html")) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error("O link do material não retornou o arquivo original.");
  }

  const buffer = await readResponseBytesCapped(response, maxBytes);
  if (buffer.byteLength === 0) throw new Error("Um dos materiais retornou um arquivo vazio.");
  return buffer;
}

/**
 * Leitura de corpo JSON com limite de tamanho para rotas da API.
 *
 * Sem limite, `request.json()` aceita corpo arbitrariamente grande: o custo
 * de memória/CPU do parse acontece antes de qualquer validação de campo.
 * Este helper corta em duas barreiras — o `Content-Length` declarado e o
 * tamanho real em bytes (o cabeçalho pode faltar ou mentir) — e só aceita
 * objeto JSON simples (nunca array, `null` ou primitivo), que é o formato
 * de todos os payloads destas rotas.
 *
 * Não substitui validação de campo nem rate limit: é a primeira barreira,
 * antes das duas.
 */

export type LimitedJsonResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; status: 400 | 413; error: string };

export interface LimitedJsonMessages {
  tooLarge?: string;
  invalid?: string;
}


export async function readLimitedJsonObject(
  request: Request,
  maxBytes: number,
  messages: LimitedJsonMessages = {},
): Promise<LimitedJsonResult> {
  const tooLarge = messages.tooLarge ?? "O corpo da solicitação excede o tamanho permitido.";
  const invalid = messages.invalid ?? "Formato de solicitação inválido.";

  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    return { ok: false, status: 413, error: tooLarge };
  }

  // Leitura em fluxo com corte no teto: corpo sem Content-Length (ou com
  // cabeçalho mentiroso) nunca é materializado inteiro na memória antes
  // da medição — para de ler e cancela o fluxo ao passar do limite.
  let rawBody: string;
  try {
    if (!request.body) {
      rawBody = await request.text();
      if (new TextEncoder().encode(rawBody).byteLength > maxBytes) {
        return { ok: false, status: 413, error: tooLarge };
      }
    } else {
      const reader = request.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => undefined);
          return { ok: false, status: 413, error: tooLarge };
        }
        chunks.push(value);
      }
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
      rawBody = new TextDecoder().decode(merged);
    }
  } catch {
    return { ok: false, status: 400, error: invalid };
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return { ok: false, status: 400, error: invalid };
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, error: invalid };
  }
  return { ok: true, value: body as Record<string, unknown> };
}

/** Campo de texto estrito: qualquer tipo diferente de string vira "". */
export function stringField(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  return typeof value === "string" ? value : "";
}

/** Content-Length declarado acima do teto (rejeitar antes de ler o corpo). */
export function contentLengthExceeds(request: Request, maxBytes: number): boolean {
  const declared = Number(request.headers.get("content-length"));
  return Number.isFinite(declared) && declared > maxBytes;
}

type LimitedBytesResult =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; status: 400 | 413; error: string };

/** Lê o corpo em fluxo com corte no teto, sem materializar acima dele. */
export async function readLimitedBytes(
  request: Request,
  maxBytes: number,
  messages: LimitedJsonMessages = {},
): Promise<LimitedBytesResult> {
  const tooLarge = messages.tooLarge ?? "O corpo da solicitação excede o tamanho permitido.";
  const invalid = messages.invalid ?? "Formato de solicitação inválido.";
  if (contentLengthExceeds(request, maxBytes)) {
    return { ok: false, status: 413, error: tooLarge };
  }
  try {
    if (!request.body) {
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (bytes.byteLength > maxBytes) return { ok: false, status: 413, error: tooLarge };
      return { ok: true, bytes };
    }
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413, error: tooLarge };
      }
      chunks.push(value);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
    return { ok: true, bytes: merged };
  } catch {
    return { ok: false, status: 400, error: invalid };
  }
}

/** Texto com teto em fluxo (ex.: relatório CSP), sem ler inteiro antes. */
export async function readLimitedText(
  request: Request,
  maxBytes: number,
  messages: LimitedJsonMessages = {},
): Promise<{ ok: true; text: string } | { ok: false; status: 400 | 413; error: string }> {
  const result = await readLimitedBytes(request, maxBytes, messages);
  if (!result.ok) return result;
  return { ok: true, text: new TextDecoder().decode(result.bytes) };
}

/**
 * Multipart com teto: lê em fluxo até o limite (arquivo + overhead do
 * formulário) e só então parseia. `request.formData()` direto bufferiza
 * o corpo inteiro antes de qualquer conferência de tamanho do arquivo.
 */
export async function readLimitedFormData(
  request: Request,
  maxBytes: number,
  messages: LimitedJsonMessages = {},
): Promise<{ ok: true; formData: FormData } | { ok: false; status: 400 | 413; error: string }> {
  const result = await readLimitedBytes(request, maxBytes, messages);
  if (!result.ok) return result;
  try {
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    const replay = new Request(request.url, {
      method: request.method,
      headers,
      body: Buffer.from(result.bytes),
    });
    return { ok: true, formData: await replay.formData() };
  } catch {
    return { ok: false, status: 400, error: messages.invalid ?? "Formato de solicitação inválido." };
  }
}

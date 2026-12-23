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

const encoder = new TextEncoder();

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

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return { ok: false, status: 400, error: invalid };
  }
  if (encoder.encode(rawBody).byteLength > maxBytes) {
    return { ok: false, status: 413, error: tooLarge };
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

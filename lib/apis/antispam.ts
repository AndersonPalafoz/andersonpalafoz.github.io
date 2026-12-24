/**
 * Anti-spam acessível no padrão ALTCHA (prova de trabalho, MIT, sem
 * cookies/rastreio/quebra-cabeça): o navegador resolve um desafio
 * SHA-256 silencioso; o servidor confere assinatura HMAC, validade e
 * uso único. Sem serviço externo, sem dado pessoal, WCAG-friendly
 * (nada para ver/ouvir/decifrar). Trocar pela lib oficial `altcha`
 * depois é só o widget: desafio/verificação seguem neste formato.
 * Defesa em camadas: honeypot + tempo mínimo de preenchimento.
 */
import { createHmac, randomBytes, createHash, timingSafeEqual } from "node:crypto";

export type Challenge = {
  salt: string; difficulty: number; expiresAt: number; signature: string;
};
export type Solution = Challenge & { nonce: number };

const DEFAULT_DIFFICULTY = 16; // ~65 mil hashes: rápido no A14, caro em massa
const TTL_MS = 10 * 60_000;
const usedSalts = new Map<string, number>();

function secret(env: Record<string, string | undefined>): string {
  const value = env.ALTCHA_HMAC_SECRET?.trim();
  if (!value || value.length < 32) {
    throw new Error("ALTCHA_HMAC_SECRET ausente/curto (server-only, 32+ caracteres).");
  }
  return value;
}

function sign(ch: Omit<Challenge, "signature">, key: string): string {
  return createHmac("sha256", key)
    .update(`${ch.salt}.${ch.difficulty}.${ch.expiresAt}`).digest("hex");
}

export function createChallenge(
  env: Record<string, string | undefined> = process.env,
  now: number = Date.now(),
  difficulty: number = DEFAULT_DIFFICULTY,
): Challenge {
  const base = {
    salt: randomBytes(16).toString("hex"),
    difficulty: Math.min(Math.max(difficulty, 12), 22),
    expiresAt: now + TTL_MS,
  };
  return { ...base, signature: sign(base, secret(env)) };
}

export function hasLeadingZeroBits(hashHex: string, bits: number): boolean {
  let remaining = bits;
  for (const char of hashHex) {
    const nibble = parseInt(char, 16);
    if (remaining >= 4) {
      if (nibble !== 0) return false;
      remaining -= 4;
    } else {
      return nibble < 2 ** (4 - remaining);
    }
    if (remaining === 0) return true;
  }
  return remaining === 0;
}

export function verifySolution(
  solution: Solution,
  env: Record<string, string | undefined> = process.env,
  now: number = Date.now(),
): { ok: boolean; motivo?: string } {
  if (!solution || typeof solution.nonce !== "number") return { ok: false, motivo: "sem-solucao" };
  if (solution.expiresAt < now) return { ok: false, motivo: "expirado" };
  const expected = sign(solution, secret(env));
  const a = Buffer.from(expected); const b = Buffer.from(String(solution.signature ?? ""));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, motivo: "assinatura" };
  if (usedSalts.has(solution.salt)) return { ok: false, motivo: "reutilizado" };
  const hash = createHash("sha256")
    .update(`${solution.salt}.${solution.nonce}`).digest("hex");
  if (!hasLeadingZeroBits(hash, solution.difficulty)) return { ok: false, motivo: "trabalho-insuficiente" };
  usedSalts.set(solution.salt, solution.expiresAt);
  for (const [salt, exp] of usedSalts) if (exp < now) usedSalts.delete(salt);
  return { ok: true };
}

/** Honeypot + tempo mínimo: bot preenche tudo e envia na hora. */
export function looksLikeBot(input: {
  honeypot?: string; startedAt?: number; now?: number; minMs?: number;
}): boolean {
  if (input.honeypot?.trim()) return true;
  const now = input.now ?? Date.now();
  if (typeof input.startedAt === "number" &&
      now - input.startedAt < (input.minMs ?? 3000)) return true;
  return false;
}

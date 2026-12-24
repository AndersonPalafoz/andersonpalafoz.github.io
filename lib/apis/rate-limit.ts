/**
 * Limite de ritmo das rotas públicas sem guardar IP: só hash com sal
 * server-only, janela curta em memória. Protege as cotas gratuitas.
 *
 * Sem `APIS_IP_HASH_SALT`, o sal é derivado de um segredo server-only já
 * existente (o mesmo usado pelo limite de contato) com separação de
 * domínio — nunca fail-open. Se nenhum segredo existir no ambiente, usa
 * sal efêmero por processo: o limite continua valendo por instância e
 * nenhum IP cru é guardado. Buckets expirados são varridos para o mapa
 * não crescer sem fim.
 */
import { createHmac, randomBytes } from "node:crypto";

const buckets = new Map<string, { at: number; count: number; windowMs: number }>();
const MAX_BUCKETS = 10_000;
let ephemeralSalt: string | null = null;

export function hashIp(ip: string, salt: string): string {
  return createHmac("sha256", salt).update(`apis-rate-limit:${ip}`).digest("hex").slice(0, 24);
}

function resolveSalt(env: Record<string, string | undefined>): string {
  const configured =
    env.APIS_IP_HASH_SALT?.trim() ||
    env.NEXTAUTH_SECRET?.trim() ||
    env.JWT_SECRET?.trim() ||
    env.BETTER_AUTH_SECRET?.trim();
  if (configured) return configured;
  ephemeralSalt ??= randomBytes(32).toString("hex");
  return ephemeralSalt;
}

function sweepExpired(now: number): void {
  for (const [key, bucket] of buckets) {
    if (now - bucket.at >= bucket.windowMs) buckets.delete(key);
  }
}

export function rateLimited(input: {
  ip: string; route: string; limit?: number; windowMs?: number;
  now?: number; env?: Record<string, string | undefined>;
}): boolean {
  const env = input.env ?? process.env;
  const salt = resolveSalt(env);
  const now = input.now ?? Date.now();
  const windowMs = input.windowMs ?? 60_000;
  if (buckets.size >= MAX_BUCKETS) sweepExpired(now);
  const key = `${input.route}:${hashIp(input.ip || "sem-ip", salt)}`;
  const bucket = buckets.get(key);
  if (!bucket || now - bucket.at >= windowMs) {
    // Mapa cheio mesmo após a varredura: recusa em vez de crescer sem fim.
    if (!bucket && buckets.size >= MAX_BUCKETS) return true;
    buckets.set(key, { at: now, count: 1, windowMs });
    return false;
  }
  bucket.count += 1;
  return bucket.count > (input.limit ?? 30);
}

export function clearRateLimit(): void { buckets.clear(); }

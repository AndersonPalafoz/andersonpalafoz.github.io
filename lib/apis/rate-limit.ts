/**
 * Limite de ritmo das rotas /api/apis/* sem guardar IP: só hash com sal
 * server-only, janela curta em memória. Protege as cotas gratuitas.
 */
import { createHmac } from "node:crypto";

const buckets = new Map<string, { at: number; count: number }>();

export function hashIp(ip: string, salt: string): string {
  return createHmac("sha256", salt).update(ip).digest("hex").slice(0, 24);
}

export function rateLimited(input: {
  ip: string; route: string; limit?: number; windowMs?: number;
  now?: number; env?: Record<string, string | undefined>;
}): boolean {
  const env = input.env ?? process.env;
  const salt = env.APIS_IP_HASH_SALT?.trim();
  if (!salt) return false; // sem sal configurado, não inventa rastreio
  const now = input.now ?? Date.now();
  const windowMs = input.windowMs ?? 60_000;
  const key = `${input.route}:${hashIp(input.ip, salt)}`;
  const bucket = buckets.get(key);
  if (!bucket || now - bucket.at >= windowMs) {
    buckets.set(key, { at: now, count: 1 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > (input.limit ?? 30);
}

export function clearRateLimit(): void { buckets.clear(); }

import { createHmac } from "node:crypto";
import { eq, lt, sql } from "drizzle-orm";
import { contactRateLimits } from "@/drizzle/schema";
import { db } from "@/lib/db";

export const CONTACT_RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_RETENTION_MS = 24 * RATE_LIMIT_WINDOW_MS;

export function hashContactRateLimitKey(ip: string, secret: string) {
  return createHmac("sha256", secret)
    .update(`contact-rate-limit:${ip}`)
    .digest("hex");
}

export function isContactRequestAllowed(requestCount: number) {
  return requestCount <= CONTACT_RATE_LIMIT_MAX;
}

function rateLimitKeyHash(scope: string, identifier: string) {
  const secret =
    process.env.NEXTAUTH_SECRET ||
    process.env.JWT_SECRET ||
    process.env.BETTER_AUTH_SECRET;

  if (!secret) {
    throw new Error("A configured application secret is required for contact rate limiting.");
  }

  return hashContactRateLimitKey(`${scope}:${identifier}`, secret);
}

/**
 * Só consulta a janela atual, sem consumir: permite contar apenas
 * FALHAS (ex.: login) — sucesso não consome o limite e não ajuda um
 * atacante a trancar a conta da vítima com tentativas corretas.
 */
export async function getLimitedRequestCount(scope: string, identifier: string) {
  const keyHash = rateLimitKeyHash(scope, identifier);
  const [bucket] = await db
    .select({
      requestCount: contactRateLimits.requestCount,
      windowStartedAt: contactRateLimits.windowStartedAt,
    })
    .from(contactRateLimits)
    .where(eq(contactRateLimits.keyHash, keyHash))
    .limit(1);
  if (!bucket) return 0;
  if (bucket.windowStartedAt.getTime() <= Date.now() - RATE_LIMIT_WINDOW_MS) return 0;
  return bucket.requestCount;
}

export async function isLimitedRequestExceeded(scope: string, identifier: string, maximum: number) {
  return (await getLimitedRequestCount(scope, identifier)) >= maximum;
}

export async function allowLimitedRequest(scope: string, identifier: string, maximum: number) {
  const keyHash = rateLimitKeyHash(scope, identifier);
  const [bucket] = await db
    .insert(contactRateLimits)
    .values({
      keyHash,
      windowStartedAt: new Date(),
      requestCount: 1,
    })
    .onConflictDoUpdate({
      target: contactRateLimits.keyHash,
      set: {
        windowStartedAt: sql`CASE WHEN ${contactRateLimits.windowStartedAt} <= now() - interval '1 hour' THEN now() ELSE ${contactRateLimits.windowStartedAt} END`,
        requestCount: sql`CASE WHEN ${contactRateLimits.windowStartedAt} <= now() - interval '1 hour' THEN 1 ELSE ${contactRateLimits.requestCount} + 1 END`,
      },
    })
    .returning({ requestCount: contactRateLimits.requestCount });

  if (!bucket) {
    throw new Error("The rate limit bucket could not be updated.");
  }

  if (Math.random() < 0.01) {
    try {
      await db
        .delete(contactRateLimits)
        .where(
          lt(
            contactRateLimits.windowStartedAt,
            new Date(Date.now() - RATE_LIMIT_RETENTION_MS),
          ),
        );
    } catch (error) {
      console.warn(
        "Não foi possível limpar janelas antigas do limite de contato:",
        error instanceof Error ? error.message : "erro desconhecido",
      );
    }
  }

  return bucket.requestCount <= maximum;
}

export function getRequestIp(headers: Headers | Record<string, string | string[] | undefined>) {
  const get = (name: string) => headers instanceof Headers ? headers.get(name) : headers[name] as string | undefined;
  const forwardedFor = get("x-forwarded-for");
  const forwardedIp = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor?.split(",")[0]?.trim();
  return (get("x-real-ip") || forwardedIp || "unknown").trim();
}

export async function allowContactRequest(ip: string) {
  return allowLimitedRequest("contact", ip, CONTACT_RATE_LIMIT_MAX);
}

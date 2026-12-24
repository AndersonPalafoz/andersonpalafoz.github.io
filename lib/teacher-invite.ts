import { createHash, randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/**
 * Convite de professor: a administração convida, a pessoa aceita.
 *
 * - Papel mínimo: convite só concede `professor`, nunca admin/superadmin.
 * - Token de 256 bits; no banco fica só o SHA-256 (como o reset de senha).
 *   O link leva o token no fragmento (#), que não vai para servidor/log.
 * - Expira em 7 dias, uso único, revogável; novo convite para o mesmo
 *   e-mail revoga o anterior pendente.
 * - Sem e-mail pago: a administração copia o link e envia pelo canal que
 *   já usa (WhatsApp). O link é mostrado uma única vez.
 * - Aceite exige sessão autenticada com o MESMO e-mail do convite.
 *
 * A tabela é garantida em runtime de forma idempotente (mesmo padrão de
 * user_security_state/super_admin, porque migração de arquivo já ficou
 * sem aplicar em produção) e também existe como migração 0100. Se o DDL
 * for recusado, as rotas respondem 503 teacher_invite_table_missing e
 * nada mais quebra.
 */
export const TEACHER_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const TEACHER_INVITE_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

export function generateTeacherInviteToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashTeacherInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const DDL = [
  `CREATE TABLE IF NOT EXISTS "teacher_invites" (
    "id" serial PRIMARY KEY,
    "email" varchar(320) NOT NULL,
    "name" varchar(180) NOT NULL,
    "tokenHash" varchar(128) NOT NULL UNIQUE,
    "invitedByEmail" varchar(320) NOT NULL,
    "expiresAt" timestamp NOT NULL,
    "acceptedAt" timestamp,
    "acceptedUserId" integer REFERENCES "users"("id") ON DELETE SET NULL,
    "revokedAt" timestamp,
    "createdAt" timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "teacher_invites_email_idx" ON "teacher_invites" (lower("email"))`,
];

let ensurePromise: Promise<boolean> | null = null;

export function ensureTeacherInviteSchema(): Promise<boolean> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        for (const statement of DDL) {
          await db.execute(sql.raw(statement));
        }
        return true;
      } catch (error) {
        console.error("Não foi possível garantir a tabela de convites de professor:", error);
        ensurePromise = null; // permite tentar de novo na próxima requisição
        return false;
      }
    })();
  }
  return ensurePromise;
}

export function isTeacherInviteTableMissing(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    const code = (current as { code?: string }).code;
    const message = current instanceof Error ? current.message : String(current);
    if (code === "42P01" || /teacher_invites/.test(message)) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/** Origem canônica para montar o link (mesma regra do reset de senha). */
export function getCanonicalOrigin(): string | null {
  const configuredOrigin = process.env.NEXTAUTH_URL
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null)
    || (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : null);
  if (!configuredOrigin) return null;
  try {
    const url = new URL(configuredOrigin);
    const allowedProtocol = url.protocol === "https:" || (process.env.NODE_ENV !== "production" && url.protocol === "http:");
    if (url.username || url.password || !allowedProtocol) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function buildTeacherInviteUrl(token: string): string {
  const path = `/convite-professor#token=${token}`;
  const origin = getCanonicalOrigin();
  return origin ? `${origin}${path}` : path;
}

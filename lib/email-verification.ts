import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  emailVerificationTokens,
  passwordResetTokens,
  userSecurityState,
  users,
} from "@/drizzle/schema";
import { sendEmailNotification } from "@/lib/email";
import { escapeHtml } from "@/lib/html-escape";
export {
  decideGoogleMerge,
  isAccountEmailVerified,
  EMAIL_PROVEN_LOGIN_METHODS,
  type EmailVerificationSubject,
  type GoogleMergeDecision,
} from "@/lib/email-verification-policy";

/**
 * Verificação de e-mail contra pré-sequestro de conta (auditoria de
 * segurança de 26/12/2026, Lote 1).
 *
 * O cadastro por e-mail/senha não prova controle do e-mail. Sem estado de
 * verificação, um atacante cadastrava o e-mail de outra pessoa, esperava a
 * vítima entrar com Google (a conta era fundida pelo e-mail) e continuava
 * entrando com a senha que ele mesmo criou — inclusive depois de a conta
 * virar professor aprovado por convite.
 *
 * Regras:
 * - `email_verified_at` (user_security_state, migração 0105) registra a
 *   prova de controle do e-mail: link de verificação, reset de senha pelo
 *   e-mail ou login Google verificado.
 * - Conta Google e conta provisionada pela equipe (senha temporária
 *   enviada ao e-mail) já nascem com o e-mail provado por outra via.
 * - Conta de senha NÃO verificada: não aceita convite de professor; a
 *   administração só aprova/promove com confirmação explícita (e a conta
 *   continua não verificada); se o dono entrar com Google verificado, a
 *   senha pré-criada é invalidada e as sessões caem (sessionVersion).
 *
 * O runtime garante coluna/tabela de forma idempotente, como
 * lib/session-version.ts e lib/teacher-invite.ts já fazem; a aplicação
 * formal da migração 0105 em produção segue pendente de aprovação
 * específica. Se a garantia falhar, a leitura falha FECHADA: conta de
 * senha sem prova registrada é tratada como não verificada.
 */

const DDL = [
  `CREATE TABLE IF NOT EXISTS "user_security_state" (
    "userId" integer PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
    "session_version" integer DEFAULT 0 NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `ALTER TABLE "user_security_state" ADD COLUMN IF NOT EXISTS "email_verified_at" timestamp`,
  `CREATE TABLE IF NOT EXISTS "email_verification_tokens" (
    "id" serial PRIMARY KEY,
    "userId" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "tokenHash" varchar(128) NOT NULL UNIQUE,
    "expiresAt" timestamp NOT NULL,
    "usedAt" timestamp,
    "createdAt" timestamp DEFAULT now() NOT NULL
  )`,
];

let ensurePromise: Promise<boolean> | null = null;

export function ensureEmailVerificationSchema(): Promise<boolean> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        for (const statement of DDL) await db.execute(sql.raw(statement));
        return true;
      } catch (error) {
        console.error("Não foi possível garantir o schema de verificação de e-mail:", error);
        ensurePromise = null;
        return false;
      }
    })();
  }
  return ensurePromise;
}

export async function getEmailVerifiedAt(userId: number): Promise<Date | null> {
  try {
    await ensureEmailVerificationSchema();
    const row = await db.query.userSecurityState.findFirst({
      where: eq(userSecurityState.userId, userId),
      columns: { emailVerifiedAt: true },
    });
    return row?.emailVerifiedAt ?? null;
  } catch (error) {
    // Falha fechada: sem leitura, conta de senha é não verificada.
    console.error("Verificação de e-mail indisponível:", error);
    return null;
  }
}

/** Mapa userId -> emailVerifiedAt para listagens (fila de aprovação). */
export async function getEmailVerifiedAtMap(
  userIds: number[],
): Promise<Map<number, Date | null>> {
  const map = new Map<number, Date | null>();
  const ids = [...new Set(userIds.filter((id) => Number.isInteger(id) && id > 0))];
  if (ids.length === 0) return map;
  try {
    await ensureEmailVerificationSchema();
    const rows = await db
      .select({
        userId: userSecurityState.userId,
        emailVerifiedAt: userSecurityState.emailVerifiedAt,
      })
      .from(userSecurityState)
      .where(inArray(userSecurityState.userId, ids));
    for (const row of rows) map.set(row.userId, row.emailVerifiedAt ?? null);
  } catch (error) {
    console.error("Verificação de e-mail indisponível na listagem:", error);
  }
  return map;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Marca o e-mail como verificado (upsert; preserva a primeira prova). */
export async function markEmailVerified(
  executor: typeof db | Tx,
  userId: number,
  at: Date = new Date(),
): Promise<void> {
  await ensureEmailVerificationSchema();
  await executor
    .insert(userSecurityState)
    .values({ userId, sessionVersion: 0, emailVerifiedAt: at, updatedAt: at })
    .onConflictDoUpdate({
      target: userSecurityState.userId,
      set: {
        emailVerifiedAt: sql`COALESCE(${userSecurityState.emailVerifiedAt}, ${at})`,
        updatedAt: at,
      },
    });
}

/**
 * Fusão Google sobre conta de senha não verificada, transacional: invalida
 * a senha pré-criada, derruba sessões (sessionVersion + 1), apaga tokens
 * de reset/verificação pendentes e registra a prova do e-mail. Se algo
 * falhar, nada muda e o login é recusado (fail closed) em vez de fundir
 * mantendo a credencial do possível atacante.
 */
export async function invalidatePrecreatedPasswordOnGoogleMerge(
  userId: number,
): Promise<void> {
  await ensureEmailVerificationSchema();
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        passwordHash: null,
        mustChangePassword: false,
        loginMethod: "google",
        updatedAt: now,
      })
      .where(eq(users.id, userId));
    await tx
      .insert(userSecurityState)
      .values({ userId, sessionVersion: 1, emailVerifiedAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: userSecurityState.userId,
        set: {
          sessionVersion: sql`${userSecurityState.sessionVersion} + 1`,
          emailVerifiedAt: now,
          updatedAt: now,
        },
      });
    await tx
      .delete(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, userId));
    await tx
      .delete(emailVerificationTokens)
      .where(eq(emailVerificationTokens.userId, userId));
  });
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export const EMAIL_VERIFICATION_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

function getCanonicalOrigin() {
  const configuredOrigin =
    process.env.NEXTAUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null) ||
    (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : null);
  if (!configuredOrigin) return null;
  try {
    const url = new URL(configuredOrigin);
    const allowedProtocol =
      url.protocol === "https:" ||
      (process.env.NODE_ENV !== "production" && url.protocol === "http:");
    if (url.username || url.password || !allowedProtocol) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Emite um token de verificação (invalidando os anteriores ainda válidos)
 * e envia o link ao e-mail. Retorna se o e-mail foi despachado; sem
 * provedor configurado, a conta segue não verificada e os outros caminhos
 * (Google, reset, confirmação explícita da administração) continuam
 * valendo — nada é marcado como verificado sem prova.
 */
export async function issueEmailVerification(user: {
  id: number;
  email: string;
  name?: string | null;
}): Promise<{ dispatched: boolean }> {
  await ensureEmailVerificationSchema();
  const token = randomBytes(32).toString("hex");
  await db.transaction(async (tx) => {
    await tx
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(emailVerificationTokens.userId, user.id),
          isNull(emailVerificationTokens.usedAt),
        ),
      );
    await tx.insert(emailVerificationTokens).values({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
    });
  });
  const origin = getCanonicalOrigin();
  if (!origin) return { dispatched: false };
  const verifyUrl = new URL("/verificar-email", origin);
  verifyUrl.searchParams.set("token", token);
  const safeName = escapeHtml(user.name || "usuário");
  const safeUrl = escapeHtml(verifyUrl.toString());
  const result = await sendEmailNotification({
    to: user.email,
    subject: "Confirme seu e-mail — Anderson Palafoz",
    htmlContent: `<p>Olá, ${safeName}.</p><p>Confirme que este e-mail é seu para liberar a análise do seu cadastro. O link expira em 24 horas e só pode ser usado uma vez.</p><p><a href="${safeUrl}">${safeUrl}</a></p><p>Se você não criou esta conta, ignore esta mensagem: sem a confirmação, ela não é aprovada.</p>`,
  });
  return { dispatched: result.success };
}

/**
 * Consome o token (uso único atômico), marca o e-mail como verificado e
 * invalida os demais tokens pendentes da conta.
 */
export async function consumeEmailVerificationToken(
  token: string,
): Promise<{ userId: number } | null> {
  if (!EMAIL_VERIFICATION_TOKEN_PATTERN.test(token)) return null;
  await ensureEmailVerificationSchema();
  const tokenHash = hashToken(token);
  return db.transaction(async (tx) => {
    const [claimed] = await tx
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(emailVerificationTokens.tokenHash, tokenHash),
          isNull(emailVerificationTokens.usedAt),
          gt(emailVerificationTokens.expiresAt, sql`now()`),
        ),
      )
      .returning({ userId: emailVerificationTokens.userId });
    if (!claimed) return null;
    const user = await tx.query.users.findFirst({
      where: eq(users.id, claimed.userId),
      columns: { id: true, deletedAt: true },
    });
    if (!user || user.deletedAt) return null;
    await markEmailVerified(tx, claimed.userId);
    await tx
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(emailVerificationTokens.userId, claimed.userId),
          isNull(emailVerificationTokens.usedAt),
        ),
      );
    return { userId: claimed.userId };
  });
}

import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { userSecurityState } from "@/drizzle/schema";

/**
 * Versão de sessão por usuário (tabela separada, ver drizzle/schema.ts).
 *
 * Troca e reset de senha incrementam a versão; o JWT carrega a versão do
 * momento do login e o callback `jwt` invalida token com versão antiga —
 * ou seja, sessões abertas em outros aparelhos caem quando a senha muda.
 * Token antigo, emitido antes desta frente (sem versão), adota a versão
 * atual uma vez, para não deslogar todo mundo no deploy.
 */
const DDL = `CREATE TABLE IF NOT EXISTS "user_security_state" (
  "userId" integer PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "session_version" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
)`;

let ensurePromise: Promise<boolean> | null = null;

export function ensureSessionVersionSchema(): Promise<boolean> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        await db.execute(sql.raw(DDL));
        return true;
      } catch (error) {
        console.error("Não foi possível garantir a tabela de versão de sessão:", error);
        ensurePromise = null;
        return false;
      }
    })();
  }
  return ensurePromise;
}

/** Versão atual do usuário; 0 quando nunca trocou a senha ou indisponível. */
export async function getSessionVersion(userId: number): Promise<number> {
  try {
    await ensureSessionVersionSchema();
    const row = await db.query.userSecurityState.findFirst({
      where: eq(userSecurityState.userId, userId),
      columns: { sessionVersion: true },
    });
    return row?.sessionVersion ?? 0;
  } catch (error) {
    console.error("Versão de sessão indisponível:", error);
    return 0;
  }
}

/** Incrementa a versão, derrubando sessões emitidas antes da troca. */
export async function bumpSessionVersion(userId: number): Promise<number> {
  try {
    await ensureSessionVersionSchema();
    const [row] = await db
      .insert(userSecurityState)
      .values({ userId, sessionVersion: 1 })
      .onConflictDoUpdate({
        target: userSecurityState.userId,
        set: {
          sessionVersion: sql`${userSecurityState.sessionVersion} + 1`,
          updatedAt: new Date(),
        },
      })
      .returning({ sessionVersion: userSecurityState.sessionVersion });
    return row?.sessionVersion ?? 0;
  } catch (error) {
    // Senha já foi trocada quando isto roda: falhar aqui não pode virar
    // erro para o usuário nem desfazer a troca. Registra e segue.
    console.error("Não foi possível derrubar sessões anteriores:", error);
    return 0;
  }
}

/**
 * Token é válido quando não tem versão (legado pré-deploy, adota a atual)
 * ou quando a versão dele é a atual do banco.
 */
export function isSessionVersionCurrent(
  tokenVersion: unknown,
  currentVersion: number,
): boolean {
  if (tokenVersion === undefined || tokenVersion === null) return true;
  return Number(tokenVersion) === currentVersion;
}

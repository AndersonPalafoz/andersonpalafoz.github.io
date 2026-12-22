import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { SUPER_ADMIN_EMAIL } from "@/lib/role-capabilities";

/**
 * Garante, uma vez por processo e de forma idempotente, que o papel
 * `super_admin` existe no enum `role` e está atribuído à conta principal.
 *
 * A migração 0091 faz o mesmo; este runtime existe porque migração de
 * arquivo já ficou sem aplicar em produção. Enquanto o banco não confirmar,
 * o provisório e-mail+admin de `getEffectiveRole` continua valendo, então
 * ninguém perde acesso se o DDL for recusado — só não avança a transição.
 *
 * `ALTER TYPE ... ADD VALUE` e o `UPDATE` que usa o valor novo vão em
 * comandos separados de propósito: o Postgres não aceita usar o valor novo
 * na mesma transação em que ele foi adicionado.
 */
let ensurePromise: Promise<boolean> | null = null;

export function ensureSuperAdminRole(): Promise<boolean> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        await db.execute(sql.raw(`ALTER TYPE "role" ADD VALUE IF NOT EXISTS 'super_admin'`));
        await db.execute(
          sql`UPDATE "users" SET "role" = 'super_admin'
              WHERE lower("email") = ${SUPER_ADMIN_EMAIL} AND "role" = 'admin'`,
        );
        return true;
      } catch (error) {
        console.error("Não foi possível garantir o papel super_admin no banco:", error);
        ensurePromise = null; // permite tentar de novo na próxima requisição
        return false;
      }
    })();
  }
  return ensurePromise;
}

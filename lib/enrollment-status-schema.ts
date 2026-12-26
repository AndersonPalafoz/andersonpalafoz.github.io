import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/**
 * Garante, uma vez por processo e de forma idempotente, que o valor
 * `cancelled` existe no enum `enrollment_status`.
 *
 * A migração 0013 adiciona esse valor, mas ela nunca foi aplicada em
 * produção: em 26/12/2026 o desvincular matrícula falhava com
 * `invalid input value for enum enrollment_status: "cancelled"`
 * (código 22P02) e a exclusão definitiva do curso de teste seguia
 * bloqueada pela matrícula ativa. Mesmo padrão de
 * `lib/super-admin-schema.ts`: migração de arquivo já ficou sem aplicar
 * em produção antes, então o runtime repete o DDL aditivo.
 *
 * `ALTER TYPE ... ADD VALUE` vai em comando separado, fora de qualquer
 * transação: o Postgres não aceita usar o valor novo na mesma transação
 * em que ele foi adicionado. Quem grava `cancelled` chama isto ANTES de
 * abrir a transação da escrita.
 */
let ensurePromise: Promise<boolean> | null = null;

export function ensureEnrollmentCancelledStatus(): Promise<boolean> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        await db.execute(
          sql.raw(`ALTER TYPE "enrollment_status" ADD VALUE IF NOT EXISTS 'cancelled'`),
        );
        return true;
      } catch (error) {
        console.error("Não foi possível garantir o status cancelled no banco:", error);
        ensurePromise = null; // permite tentar de novo na próxima requisição
        return false;
      }
    })();
  }
  return ensurePromise;
}

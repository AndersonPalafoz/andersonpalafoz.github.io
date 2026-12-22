import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { certificateRevocations } from "@/drizzle/schema";

/**
 * Revogação de certificado (tabela separada, ver drizzle/schema.ts).
 * A migração 0091 cria a tabela; o runtime repete o DDL idempotente porque
 * migração de arquivo já ficou sem aplicar em produção. Se a tabela estiver
 * indisponível, a verificação pública degrada para o comportamento anterior
 * (válido) em vez de derrubar a rota — e o erro fica no log.
 */
const DDL = `CREATE TABLE IF NOT EXISTS "certificate_revocations" (
  "certificate_id" integer PRIMARY KEY REFERENCES "certificates"("id") ON DELETE CASCADE,
  "revoked_at" timestamp DEFAULT now() NOT NULL,
  "revoked_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "reason" text
)`;

let ensurePromise: Promise<boolean> | null = null;

export function ensureCertificateRevocationSchema(): Promise<boolean> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        await db.execute(sql.raw(DDL));
        return true;
      } catch (error) {
        console.error("Não foi possível garantir a tabela de revogação de certificados:", error);
        ensurePromise = null;
        return false;
      }
    })();
  }
  return ensurePromise;
}

export async function getCertificateRevocation(certificateId: number) {
  try {
    await ensureCertificateRevocationSchema();
    return (
      (await db.query.certificateRevocations.findFirst({
        where: eq(certificateRevocations.certificateId, certificateId),
      })) ?? null
    );
  } catch (error) {
    console.error("Revogação de certificado indisponível:", error);
    return null;
  }
}

/** IDs revogados entre os informados, para a lista administrativa. */
export async function getRevokedCertificateIds(certificateIds: number[]): Promise<Set<number>> {
  if (certificateIds.length === 0) return new Set();
  try {
    await ensureCertificateRevocationSchema();
    const rows = await db
      .select({ certificateId: certificateRevocations.certificateId })
      .from(certificateRevocations)
      .where(inArray(certificateRevocations.certificateId, certificateIds));
    return new Set(rows.map((row) => row.certificateId));
  } catch (error) {
    console.error("Lista de certificados revogados indisponível:", error);
    return new Set();
  }
}

export async function revokeCertificate(input: {
  certificateId: number;
  revokedBy: number;
  reason?: string | null;
}) {
  await ensureCertificateRevocationSchema();
  const [row] = await db
    .insert(certificateRevocations)
    .values({
      certificateId: input.certificateId,
      revokedBy: input.revokedBy,
      reason: input.reason?.trim() || null,
    })
    .onConflictDoUpdate({
      target: certificateRevocations.certificateId,
      set: {
        revokedAt: new Date(),
        revokedBy: input.revokedBy,
        reason: input.reason?.trim() || null,
      },
    })
    .returning();
  return row;
}

export async function unrevokeCertificate(certificateId: number) {
  await ensureCertificateRevocationSchema();
  await db
    .delete(certificateRevocations)
    .where(eq(certificateRevocations.certificateId, certificateId));
}

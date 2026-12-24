import { count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  manualAccessGrants,
  materialComments,
  materialProgress,
  savedMaterials,
} from "@/drizzle/schema";

/**
 * Impacto de mandar um material para a lixeira / excluir definitivamente.
 * Cortesia (manualAccessGrants) é vínculo de acesso pago liberado: na
 * lixeira o aluno perde o acesso (exige confirmação reforçada) e a
 * exclusão definitiva é bloqueada enquanto a cortesia existir — antes,
 * ela caía em cascata em silêncio. Progresso, salvos e comentários são
 * registros do aluno que a exclusão definitiva apaga em cascata; entram
 * na contagem para a tela avisar, sem bloquear sozinhos.
 */
export interface MaterialDeletionImpact {
  manualGrants: number;
  progressRecords: number;
  savedRecords: number;
  comments: number;
  /** Vínculos que bloqueiam a exclusão definitiva. */
  blockingTotal: number;
  total: number;
}

export async function getMaterialDeletionImpact(materialId: number): Promise<MaterialDeletionImpact> {
  const [grantRows, progressRows, savedRows, commentRows] = await Promise.all([
    db.select({ total: count() }).from(manualAccessGrants).where(eq(manualAccessGrants.materialId, materialId)),
    db.select({ total: count() }).from(materialProgress).where(eq(materialProgress.materialId, materialId)),
    db.select({ total: count() }).from(savedMaterials).where(eq(savedMaterials.materialId, materialId)),
    db.select({ total: count() }).from(materialComments).where(eq(materialComments.materialId, materialId)),
  ]);
  const manualGrants = grantRows[0]?.total ?? 0;
  const progressRecords = progressRows[0]?.total ?? 0;
  const savedRecords = savedRows[0]?.total ?? 0;
  const comments = commentRows[0]?.total ?? 0;
  return {
    manualGrants,
    progressRecords,
    savedRecords,
    comments,
    blockingTotal: manualGrants,
    total: manualGrants + progressRecords + savedRecords + comments,
  };
}

export function describeMaterialDeletionImpact(impact: MaterialDeletionImpact): string {
  const parts: string[] = [];
  if (impact.manualGrants > 0) parts.push(`${impact.manualGrants} cortesia(s) de acesso`);
  if (impact.progressRecords > 0) parts.push(`${impact.progressRecords} registro(s) de progresso`);
  if (impact.savedRecords > 0) parts.push(`${impact.savedRecords} aluno(s) com o material salvo`);
  if (impact.comments > 0) parts.push(`${impact.comments} comentário(s)`);
  return parts.join(", ");
}

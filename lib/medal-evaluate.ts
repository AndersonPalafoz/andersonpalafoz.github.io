import { awardMedalIfEligible } from "@/lib/medal-awards";
import { loadMedalCounts } from "@/lib/medal-counts";
import { eligibleMedalCodes, type MedalCounts } from "@/lib/medal-triggers";

/**
 * Concede (idempotente) todas as medalhas automáticas que as contagens reais
 * já satisfazem e devolve os códigos concedidos AGORA — para celebração
 * imediata no evento e concessão retroativa ao abrir a galeria (aluno antigo
 * não perde medalha nova que já merecia). Medalha já concedida/revogada
 * manualmente não é duplicada: awardMedalIfEligible decide.
 */
export async function awardEligibleMedals(
  userId: number,
  counts?: MedalCounts,
): Promise<string[]> {
  const resolved = counts ?? (await loadMedalCounts(userId));
  const awarded: string[] = [];
  for (const code of eligibleMedalCodes(resolved)) {
    const result = await awardMedalIfEligible({ userId, medalCode: code });
    if (result.awarded) awarded.push(result.medal.medalCode);
  }
  return awarded;
}

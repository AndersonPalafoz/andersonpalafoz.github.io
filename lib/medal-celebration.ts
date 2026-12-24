import { getPilotMedal } from "@/lib/medal-pilot-catalog";

/** Texto da celebração imediata a partir de awardedMedals/pointsAwarded da API. */
export function medalCelebrationMessage(payload: {
  awardedMedals?: unknown;
  pointsAwarded?: unknown;
}): string | null {
  const codes = Array.isArray(payload.awardedMedals)
    ? payload.awardedMedals.filter((code): code is string => typeof code === "string")
    : [];
  const points = typeof payload.pointsAwarded === "number" && payload.pointsAwarded > 0
    ? payload.pointsAwarded
    : 0;
  if (codes.length === 0 && points === 0) return null;
  const titles = codes.map((code) => getPilotMedal(code)?.title ?? code);
  const parts: string[] = [];
  if (titles.length === 1) parts.push(`Nova medalha: ${titles[0]}!`);
  if (titles.length > 1) parts.push(`Novas medalhas: ${titles.join(", ")}!`);
  if (points > 0) parts.push(`+${points} pontos de constância.`);
  return parts.join(" ");
}

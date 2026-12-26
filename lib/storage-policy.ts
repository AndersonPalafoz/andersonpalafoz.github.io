import { createHash } from "node:crypto";

/** Política de armazenamento (26/12/2026): tudo grátis, sem risco de cobrança.
 * Limites gratuitos de referência: Vercel Hobby 100 GB transferência/mês e
 * 100 deployments/dia; Neon Free 1 GB Postgres/projeto, 100 CU-horas e
 * 5 GB egress/mês; Supabase Free 1 GB arquivos, 5+5 GB egress/mês.
 * Alertar em 50%, agir em 70%, parar mídia nova em 85% até limpar/migrar. */
export const STORAGE_ALERT_THRESHOLDS = { warn: 0.5, act: 0.7, stopNewMedia: 0.85 } as const;
export const STORAGE_QUOTAS = {
  publicRepoBytes: 25 * 1024 * 1024,
  publicFileBytes: 2 * 1024 * 1024,
  imageBytes: 5 * 1024 * 1024,
  avatarBytes: 2 * 1024 * 1024,
  speakingAudioBytes: 5 * 1024 * 1024,
  listeningAudioBytes: 15 * 1024 * 1024,
  certificatePdfBytes: 5 * 1024 * 1024,
  neonDatabaseBytes: 1024 * 1024 * 1024,
  supabaseFilesBytes: 1024 * 1024 * 1024,
} as const;

/** Nome por conteúdo: mesmo arquivo = mesmo caminho (deduplicação). */
export function contentHashName(bytes: Uint8Array, extension: string) {
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 32);
  return `${hash}.${extension.replace(/^\./, "").toLowerCase()}`;
}

export function storageLevel(usedBytes: number, quotaBytes: number) {
  const ratio = quotaBytes > 0 ? usedBytes / quotaBytes : 1;
  if (ratio >= STORAGE_ALERT_THRESHOLDS.stopNewMedia) return "parar-midia-nova" as const;
  if (ratio >= STORAGE_ALERT_THRESHOLDS.act) return "agir" as const;
  if (ratio >= STORAGE_ALERT_THRESHOLDS.warn) return "alertar" as const;
  return "ok" as const;
}

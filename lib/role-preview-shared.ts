export const ROLE_PREVIEW_COOKIE = "ap_role_preview";
export const ROLE_PREVIEW_STORAGE_KEY = "ap-role-preview";
export const ROLE_PREVIEW_STARTED_AT_KEY = "ap-role-preview-started-at";

/**
 * A prévia acompanha a sessão autenticada (7 dias no NextAuth) e é
 * renovada pelo cliente enquanto o painel está aberto. Ela não expira
 * sozinha no meio do uso: só termina quando o superadmin volta
 * manualmente para Superadmin (ou quando a própria sessão acaba e o
 * navegador deixa de renovar o cookie).
 */
export const ROLE_PREVIEW_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
export const ROLE_PREVIEW_REFRESH_MS = 15 * 60 * 1000;

export type PreviewRole = "admin" | "professor" | "student";

export function isPreviewRole(value: unknown): value is PreviewRole {
  return value === "admin" || value === "professor" || value === "student";
}

export function formatPreviewElapsed(startedAt: number | null, now: number): string {
  if (!startedAt || !Number.isFinite(startedAt) || startedAt > now) return "agora";
  const minutes = Math.floor((now - startedAt) / 60_000);
  if (minutes < 1) return "há menos de 1 minuto";
  if (minutes < 60) return `há ${minutes} ${minutes === 1 ? "minuto" : "minutos"}`;
  const hours = Math.floor(minutes / 60);
  const restMinutes = minutes % 60;
  if (hours < 24) {
    return restMinutes
      ? `há ${hours}h ${restMinutes}min`
      : `há ${hours} ${hours === 1 ? "hora" : "horas"}`;
  }
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  return restHours
    ? `há ${days} ${days === 1 ? "dia" : "dias"} e ${restHours}h`
    : `há ${days} ${days === 1 ? "dia" : "dias"}`;
}

import { verifyPassword } from "./password";

/**
 * Reautenticação recente para ações sensíveis da própria conta
 * (baixar dados, solicitar exclusão).
 *
 * - Conta com senha: senha atual, como já era.
 * - Conta só-Google/sem senha: login Google RECENTE de verdade. O fluxo
 *   pede `prompt=login` + `max_age=0` ao Google, que força digitar a
 *   senha de novo e devolve `auth_time` no id_token; o callback `jwt`
 *   grava esse instante em `token.reauthAt`. Login Google comum (SSO
 *   silencioso, sem `auth_time`) NÃO conta como reautenticação — sessão
 *   aberta sozinha não baixa CPF/telefone/transcrições.
 * - Quem tem senha mas entrou com Google pode usar qualquer um dos dois.
 */
export const REAUTH_WINDOW_MS = 10 * 60 * 1000;
// Tolerância de relógio para auth_time levemente no futuro.
const CLOCK_SKEW_MS = 60 * 1000;

export function isRecentGoogleReauth(
  provider: string | null | undefined,
  reauthAt: number | null | undefined,
  now: number = Date.now(),
): boolean {
  if (provider !== "google") return false;
  if (typeof reauthAt !== "number" || !Number.isFinite(reauthAt) || reauthAt <= 0) return false;
  const age = now - reauthAt;
  return age >= -CLOCK_SKEW_MS && age <= REAUTH_WINDOW_MS;
}

export type SensitiveReauthResult =
  | { ok: true; method: "password" | "google" }
  | { ok: false; code: "reauth_required" | "google_reauth_required" };

export function checkSensitiveReauth(input: {
  passwordHash: string | null | undefined;
  currentPassword: string;
  provider: string | null | undefined;
  reauthAt: number | null | undefined;
  now?: number;
}): SensitiveReauthResult {
  if (isRecentGoogleReauth(input.provider, input.reauthAt, input.now)) {
    return { ok: true, method: "google" };
  }
  if (input.passwordHash) {
    if (input.currentPassword && verifyPassword(input.currentPassword, input.passwordHash)) {
      return { ok: true, method: "password" };
    }
    return { ok: false, code: "reauth_required" };
  }
  return { ok: false, code: "google_reauth_required" };
}

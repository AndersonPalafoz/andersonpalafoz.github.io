/**
 * Regras puras de verificação de e-mail (sem banco): quem já provou
 * controle do e-mail e o que fazer na fusão com login Google.
 * Ver lib/email-verification.ts para o contexto completo.
 */

/** Métodos em que o e-mail já foi provado por outra via (Google/equipe). */
export const EMAIL_PROVEN_LOGIN_METHODS = [
  "google",
  "admin-created",
  "external-password",
] as const;

export type EmailVerificationSubject = {
  loginMethod: string | null | undefined;
  passwordHash: string | null | undefined;
};

/**
 * A conta provou controle do e-mail? Conta sem senha não tem credencial
 * pré-sequestrável; conta Google/provisionada provou por outra via; conta
 * de senha autocadastrada só com `email_verified_at` registrado.
 */
export function isAccountEmailVerified(
  subject: EmailVerificationSubject,
  emailVerifiedAt: Date | null | undefined,
): boolean {
  if (emailVerifiedAt) return true;
  if (!subject.passwordHash) return true;
  return (EMAIL_PROVEN_LOGIN_METHODS as readonly string[]).includes(
    subject.loginMethod ?? "",
  );
}

export type GoogleMergeDecision =
  | "create-verified"
  | "merge-verified"
  | "invalidate-precreated-password";

/**
 * O que fazer quando um login Google com e-mail verificado encontra (ou
 * não) uma conta existente com o mesmo e-mail.
 */
export function decideGoogleMerge(
  existing: (EmailVerificationSubject & { emailVerifiedAt?: Date | null }) | null,
): GoogleMergeDecision {
  if (!existing) return "create-verified";
  if (isAccountEmailVerified(existing, existing.emailVerifiedAt)) {
    return "merge-verified";
  }
  // Conta de senha não verificada: quem criou a senha pode não ser o dono
  // do e-mail. A fusão só acontece invalidando a senha pré-criada.
  return "invalidate-precreated-password";
}


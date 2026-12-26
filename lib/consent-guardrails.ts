/**
 * Guardrails P0 CDC/LGPD sem migração (26/12/2026).
 *
 * Não há coluna de consentimento no schema (`users` não guarda aceite,
 * data de nascimento nem responsável). Por isso:
 * - cadastro/solicitação de acesso: o servidor exige as declarações
 *   explícitas antes de criar conta ou enfileirar aprovação, mas ainda
 *   NÃO persiste a prova — o gate de schema está em
 *   docs/p0-cdc-lgpd-gates-20261226.md;
 * - checkout: o aceite vai nos metadados da sessão Stripe (registro já
 *   existente, sem migração), com versão e instante do aceite;
 * - Speaking: opt-in separado a cada envio, exigido no servidor antes
 *   do upload; a persistência por tentativa também depende do gate.
 *
 * Ao atualizar /termos ou /politica-privacidade, atualize as versões
 * abaixo no mesmo commit para o aceite apontar para o texto vigente.
 */
export const TERMS_VERSION = "termos-2026-12-26";
export const PRIVACY_VERSION = "privacidade-2026-12-26";

export const CERTIFICATE_DISCLAIMER =
  "Certificado de conclusão de curso livre: não é certificação oficial de proficiência nem diploma reconhecido pelo MEC.";

export interface AcceptanceDeclarations {
  acceptedTerms?: unknown;
  adultOrGuardianDeclaration?: unknown;
}

export type AcceptanceError = {
  code: "TERMS_ACCEPTANCE_REQUIRED" | "ADULT_OR_GUARDIAN_DECLARATION_REQUIRED";
  error: string;
};

/**
 * Aceite dos termos/privacidade e declaração de maioridade ou de
 * autorização do responsável legal são atos separados: um não substitui
 * o outro. Só `true` literal conta — ausência, string ou truthy qualquer
 * recusam, para cliente antigo/cacheado não passar sem declarar.
 */
export function validateAcceptanceDeclarations(
  body: AcceptanceDeclarations | null | undefined,
): AcceptanceError | null {
  if (body?.acceptedTerms !== true) {
    return {
      code: "TERMS_ACCEPTANCE_REQUIRED",
      error: "Para continuar, leia e aceite os Termos e Condições e a Política de Privacidade.",
    };
  }
  if (body?.adultOrGuardianDeclaration !== true) {
    return {
      code: "ADULT_OR_GUARDIAN_DECLARATION_REQUIRED",
      error:
        "Para continuar, declare que você tem 18 anos ou mais ou que é o responsável legal do aluno menor (ou tem autorização dele).",
    };
  }
  return null;
}

/** Metadados Stripe do aceite: prova do que foi aceito e quando. */
export function checkoutAcceptanceMetadata(now: Date = new Date()): Record<string, string> {
  return {
    terms_version: TERMS_VERSION,
    privacy_version: PRIVACY_VERSION,
    terms_accepted_at: now.toISOString(),
    adult_or_guardian_declaration: "1",
  };
}

/**
 * Preço exibido na confirmação × preço que o Stripe vai cobrar.
 * Divergência (preço mudou entre a tela e o clique) bloqueia e pede
 * nova confirmação, em vez de cobrar valor diferente do confirmado.
 * Sem `expectedPriceCents` (cliente que não exibiu sumário) não bloqueia
 * por preço — mas o aceite continua obrigatório para todos.
 */
export function priceChangedSinceConfirmation(
  expectedPriceCents: unknown,
  actualSubtotalCents: number,
): boolean {
  if (typeof expectedPriceCents !== "number" || !Number.isInteger(expectedPriceCents)) return false;
  return expectedPriceCents !== actualSubtotalCents;
}

export const PRICE_CHANGED_ERROR = {
  code: "PRICE_CHANGED",
  error: "O preço mudou desde a confirmação. Confira o novo valor e confirme novamente antes de pagar.",
} as const;

/** Opt-in de Speaking por envio: só o valor exato "1" autoriza o upload. */
export function hasSpeakingConsent(formValue: FormDataEntryValue | null): boolean {
  return formValue === "1";
}

export const SPEAKING_CONSENT_ERROR = {
  code: "SPEAKING_CONSENT_REQUIRED",
  error:
    "Para enviar a gravação, autorize o envio ao professor. Se o aluno é menor de 18 anos, o envio precisa da autorização do responsável legal.",
} as const;

export function formatBrlFromCents(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

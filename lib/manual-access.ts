/**
 * Origem de uma concessão em `manual_access_grants`.
 *
 * A mesma tabela guarda dois registros bem diferentes:
 * - cortesia: liberação manual do superadministrador (permanente até revogar);
 * - compra: cumprimento automático de material pago via Stripe
 *   (`fulfillMaterialPurchase` grava o motivo "Compra via Stripe (sessão …)").
 *
 * Compra NÃO é cortesia: não pode ser revogada nesta tela (reembolso é outro
 * fluxo) e o ID da sessão do Stripe nunca deve aparecer no histórico.
 */
export const STRIPE_PURCHASE_REASON_PREFIX = "Compra via Stripe";

export function isStripePurchaseGrant(reason: string | null | undefined): boolean {
  return Boolean(reason?.trim().startsWith(STRIPE_PURCHASE_REASON_PREFIX));
}

export type ManualAccessSource = "cortesia" | "compra";

export function manualAccessSource(reason: string | null | undefined): ManualAccessSource {
  return isStripePurchaseGrant(reason) ? "compra" : "cortesia";
}

/** Motivo exibível no histórico, sem vazar ID de sessão do Stripe. */
export function displayGrantReason(reason: string | null | undefined): string {
  if (isStripePurchaseGrant(reason)) return "Compra paga via Stripe";
  return reason?.trim() || "Cortesia do superadministrador";
}

/** Teto da justificativa de cortesia (auditoria lê, não é redação). */
export const MANUAL_ACCESS_REASON_MAX = 500;

/**
 * Escapa curingas do ILIKE: buscar "%" ou "_" é texto literal do aluno,
 * não pode ampliar a busca para todo mundo.
 */
export function escapeIlikeTerm(term: string): string {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

import { createHash } from "node:crypto";

/**
 * Guardrails puros do checkout Stripe (Lote 3 de segurança, 26/12/2026):
 * idempotência, expiração curta e validação de forma do carrinho.
 *
 * Idempotência: a chave é determinística por usuário + itens/preços +
 * subtotal dentro de uma janela de tentativa de 10 minutos. Clique duplo e
 * retry de rede na mesma janela devolvem a MESMA sessão do Stripe (a chave
 * de idempotência do Stripe vale 24h); mudar itens/preço ou esperar a
 * janela passar cria sessão nova. Para a chave funcionar, todos os
 * parâmetros da criação precisam ser determinísticos na janela — por isso
 * `expires_at` e o instante de aceite gravado nos metadados derivam do
 * início da janela, nunca de `new Date()` solto (parâmetro divergente com
 * a mesma chave faz o Stripe recusar com erro de idempotência). O instante
 * autoritativo da compra continua sendo o `created` da sessão no Stripe.
 *
 * Expiração: 2h a partir do início da janela (110–120 min restantes).
 * Curta o bastante para limitar sessão pagável esquecida e corrida de
 * cupom, longa o bastante para Pix (o Stripe exige mínimo de 30 min).
 */
export const CHECKOUT_ATTEMPT_WINDOW_MS = 10 * 60 * 1000;
export const CHECKOUT_SESSION_TTL_SECONDS = 2 * 60 * 60;
export const MAX_CART_ITEMS = 20;

export interface CheckoutAttempt {
  /** Início da janela de tentativa (ms desde epoch, múltiplo da janela). */
  windowStartMs: number;
  /** Data determinística da janela, para metadados de aceite. */
  windowStart: Date;
  /** `expires_at` (segundos) determinístico da janela. */
  expiresAtSeconds: number;
}

export function checkoutAttempt(now: Date = new Date()): CheckoutAttempt {
  const windowStartMs = Math.floor(now.getTime() / CHECKOUT_ATTEMPT_WINDOW_MS) * CHECKOUT_ATTEMPT_WINDOW_MS;
  return {
    windowStartMs,
    windowStart: new Date(windowStartMs),
    expiresAtSeconds: Math.floor(windowStartMs / 1000) + CHECKOUT_SESSION_TTL_SECONDS,
  };
}

export interface CheckoutIdempotencyItem {
  kind: "course" | "material";
  id: number;
  offerId?: number | null;
  priceId: string;
  unitAmountCents: number;
}

/**
 * Chave de idempotência da criação da sessão. Inclui preço cobrado
 * (priceId + valor) para que rotação de preço na mesma janela gere sessão
 * nova em vez de reaproveitar a de preço antigo.
 */
export function checkoutIdempotencyKey(input: {
  userId: number;
  items: CheckoutIdempotencyItem[];
  subtotalCents: number;
  attempt: CheckoutAttempt;
}): string {
  const fingerprint = input.items
    .map((item) => `${item.kind}:${item.id}:${item.offerId ?? 0}:${item.priceId}:${item.unitAmountCents}`)
    .sort()
    .join(",");
  const hash = createHash("sha256")
    .update(`checkout:v1:${input.userId}:${input.attempt.windowStartMs}:${input.subtotalCents}:${fingerprint}`)
    .digest("hex");
  return `checkout-${hash}`;
}

export type CartShapeItem = { kind: "course" | "material"; id: number; offerId: number | null };

export type CartShapeValidation =
  | { ok: true; items: CartShapeItem[] }
  | { ok: false; status: number; error: string };

/**
 * Forma do carrinho, validada antes de qualquer leitura de preço — as
 * mesmas recusas da compra individual, sem truncar em silêncio:
 * - acima de 20 itens: recusa (antes cortava os excedentes sem avisar);
 * - mesmo curso/material duas vezes (mesmo com ofertas diferentes):
 *   recusa, porque o acesso é 1 por aluno e a segunda cobrança seria
 *   duplicada;
 * - item malformado: recusa.
 */
export function validateCartShape(rawItems: unknown): CartShapeValidation {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, status: 400, error: "Carrinho vazio." };
  }
  if (rawItems.length > MAX_CART_ITEMS) {
    return {
      ok: false,
      status: 400,
      error: `O carrinho aceita no máximo ${MAX_CART_ITEMS} itens por compra. Remova itens e tente novamente.`,
    };
  }
  const seen = new Set<string>();
  const items: CartShapeItem[] = [];
  for (const raw of rawItems) {
    const kind = (raw as { kind?: unknown } | null)?.kind;
    const id = Number((raw as { id?: unknown } | null)?.id);
    const rawOfferId = (raw as { offerId?: unknown } | null)?.offerId;
    const offerId = rawOfferId ? Number(rawOfferId) : null;
    if ((kind !== "course" && kind !== "material") || !Number.isInteger(id) || id <= 0) {
      return { ok: false, status: 400, error: "Item do carrinho inválido." };
    }
    if (offerId !== null && (!Number.isInteger(offerId) || offerId <= 0)) {
      return { ok: false, status: 400, error: "Oferta inválida." };
    }
    if (kind === "material" && offerId !== null) {
      return { ok: false, status: 400, error: "Item do carrinho inválido." };
    }
    const key = `${kind}:${id}`;
    if (seen.has(key)) {
      return {
        ok: false,
        status: 400,
        error: "O carrinho tem o mesmo item mais de uma vez. Cada curso ou material é 1 acesso por aluno; remova a duplicidade.",
      };
    }
    seen.add(key);
    items.push({ kind, id, offerId });
  }
  return { ok: true, items };
}

/**
 * O preço cobrado na sessão paga é aceitável para o item? Aceita o
 * `stripePriceId` atual OU o snapshot gravado nos metadados na criação da
 * sessão (rotação de preço entre checkout e webhook não pode recusar
 * compra já paga pelo valor exibido). Sem snapshot e sem priceId atual,
 * recusa — nunca libera por valor não conferido.
 */
export function paidPriceMatches(input: {
  lineItemPriceId: string | null;
  lineItemUnitAmountCents: number | null;
  currentStripePriceId: string | null | undefined;
  snapshotUnitAmountCents: number | null | undefined;
}): boolean {
  if (input.currentStripePriceId && input.lineItemPriceId === input.currentStripePriceId) return true;
  return (
    Number.isInteger(input.snapshotUnitAmountCents) &&
    (input.snapshotUnitAmountCents as number) > 0 &&
    input.lineItemUnitAmountCents === input.snapshotUnitAmountCents
  );
}

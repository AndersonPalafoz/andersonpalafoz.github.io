import type Stripe from "stripe";
import { and, eq, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";

/**
 * Stripe Customer estável por usuário (Lote 3 de segurança).
 *
 * Antes, cada checkout usava `customer_creation: "always"` sem persistir
 * o Customer: compras repetidas geravam Customers distintos, o limite de
 * 1 resgate de cupom por usuário não encontrava o resgate anterior e
 * listagem/cancelamento de assinaturas (que leem `users.stripeCustomerId`)
 * nunca funcionavam. Agora:
 *
 * - checkout reutiliza `users.stripeCustomerId` persistido;
 * - sem vínculo, cria UM Customer com chave de idempotência por usuário
 *   (cliques/retrys simultâneos convergem para o mesmo Customer) e
 *   persiste com UPDATE condicional (só grava se ainda estiver vazio ou
 *   igual — corrida nunca sobrescreve o vínculo de outra requisição);
 * - Customer apagado no Stripe é substituído uma vez e o novo vínculo é
 *   persistido;
 * - Customer antigo de checkout guest com o mesmo e-mail NÃO é adotado
 *   automaticamente (e-mail da conta pode não estar verificado; adotar
 *   ligaria histórico/assinaturas de outra pessoa). O histórico antigo
 *   continua contado na retaguarda de cupom por e-mail
 *   (`countUserCouponRedemptions`) e a fusão de Customers duplicados é
 *   decisão manual no painel Stripe.
 */
export interface StripeCustomerUser {
  id: number;
  email: string | null;
  stripeCustomerId: string | null;
}

/** Persiste o vínculo só se vazio ou igual; devolve o vínculo vigente. */
export async function linkStripeCustomer(userId: number, stripeCustomerId: string): Promise<string> {
  const updated = await db
    .update(users)
    .set({ stripeCustomerId, updatedAt: new Date() })
    .where(
      and(
        eq(users.id, userId),
        or(isNull(users.stripeCustomerId), eq(users.stripeCustomerId, stripeCustomerId)),
      ),
    )
    .returning({ stripeCustomerId: users.stripeCustomerId });
  if (updated[0]?.stripeCustomerId) return updated[0].stripeCustomerId;
  const current = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { stripeCustomerId: true },
  });
  if (current?.stripeCustomerId) {
    if (current.stripeCustomerId !== stripeCustomerId) {
      console.error("[Stripe Customer] vínculo estável já existe; novo Customer não adotado", {
        userId,
      });
    }
    return current.stripeCustomerId;
  }
  return stripeCustomerId;
}

async function customerIsUsable(stripe: Stripe, customerId: string): Promise<boolean> {
  try {
    const customer = await stripe.customers.retrieve(customerId);
    return !(customer as Stripe.DeletedCustomer).deleted;
  } catch (error) {
    const code = (error as { code?: string }).code;
    const status = (error as { statusCode?: number }).statusCode;
    if (code === "resource_missing" || status === 404) return false;
    throw error;
  }
}

/**
 * Customer estável do usuário, criando e persistindo na primeira compra.
 * Lança em falha do Stripe/banco: checkout sem Customer estável não nasce
 * (é ele que sustenta o limite de cupom e as assinaturas).
 */
export async function ensureStripeCustomer(
  stripe: Stripe,
  user: StripeCustomerUser,
): Promise<string> {
  if (user.stripeCustomerId && (await customerIsUsable(stripe, user.stripeCustomerId))) {
    return user.stripeCustomerId;
  }
  const replacingDeleted = Boolean(user.stripeCustomerId);
  const customer = await stripe.customers.create(
    {
      email: user.email || undefined,
      metadata: { user_id: String(user.id) },
    },
    // Determinístico por usuário (e pela troca de Customer apagado):
    // requisições simultâneas recebem o mesmo Customer do Stripe.
    { idempotencyKey: `customer-user-${user.id}${replacingDeleted ? `-replace-${user.stripeCustomerId}` : ""}` },
  );
  if (!replacingDeleted) {
    return linkStripeCustomer(user.id, customer.id);
  }
  // Substituição de Customer apagado/inexistente: troca só se o vínculo
  // ainda for o antigo (outra requisição pode ter trocado antes).
  const updated = await db
    .update(users)
    .set({ stripeCustomerId: customer.id, updatedAt: new Date() })
    .where(and(eq(users.id, user.id), eq(users.stripeCustomerId, user.stripeCustomerId as string)))
    .returning({ stripeCustomerId: users.stripeCustomerId });
  if (updated[0]?.stripeCustomerId) return updated[0].stripeCustomerId;
  const current = await db.query.users.findFirst({
    where: eq(users.id, user.id),
    columns: { stripeCustomerId: true },
  });
  return current?.stripeCustomerId || customer.id;
}

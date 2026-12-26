import { and, eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { couponRedemptions, stripeWebhookEvents } from "@/drizzle/schema";

/**
 * Estado durável do webhook Stripe (Lote 3 de segurança, migração 0105):
 * idempotência por evento, trava local de resgate de cupom e fila de
 * revisão manual de compra paga.
 *
 * As tabelas são garantidas em runtime de forma idempotente (mesmo padrão
 * de teacher_invites/user_security_state) e também existem como migração
 * aditiva 0105. Se o DDL for recusado (permissão), as funções devolvem
 * "indisponível" e o webhook segue pelo caminho anterior (fulfillment
 * idempotente por sessão + contagem de cupom no Stripe) em vez de
 * recusar compra paga — degradado, nunca quebrado.
 */
const DDL = [
  `CREATE TABLE IF NOT EXISTS "coupon_redemptions" (
    "id" serial PRIMARY KEY,
    "couponId" integer NOT NULL REFERENCES "coupons"("id"),
    "userId" integer NOT NULL REFERENCES "users"("id"),
    "stripeCouponId" varchar(255) NOT NULL,
    "stripeCheckoutSessionId" varchar(255) NOT NULL UNIQUE,
    "createdAt" timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "coupon_redemptions_coupon_user_unique_idx"
     ON "coupon_redemptions" ("couponId", "userId")`,
  `CREATE TABLE IF NOT EXISTS "stripe_webhook_events" (
    "id" serial PRIMARY KEY,
    "eventId" varchar(255) NOT NULL UNIQUE,
    "eventType" varchar(128) NOT NULL,
    "stripeCheckoutSessionId" varchar(255),
    "status" varchar(32) NOT NULL DEFAULT 'processing',
    "details" text,
    "createdAt" timestamp NOT NULL DEFAULT now(),
    "updatedAt" timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "stripe_webhook_events_status_idx"
     ON "stripe_webhook_events" ("status")`,
  `CREATE INDEX IF NOT EXISTS "stripe_webhook_events_session_idx"
     ON "stripe_webhook_events" ("stripeCheckoutSessionId")`,
];

let ensurePromise: Promise<boolean> | null = null;

export function ensureStripeWebhookSchema(): Promise<boolean> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        for (const statement of DDL) {
          await db.execute(sql.raw(statement));
        }
        return true;
      } catch (error) {
        console.error(
          "[Stripe Webhook] tabelas de idempotência/resgate indisponíveis; seguindo degradado",
          error instanceof Error ? error.message : "erro desconhecido",
        );
        ensurePromise = null; // tenta de novo na próxima requisição
        return false;
      }
    })();
  }
  return ensurePromise;
}

export type WebhookEventClaim =
  | { state: "claimed" }
  | { state: "already_completed" }
  | { state: "already_manual_review" }
  | { state: "unavailable" };

/**
 * Registra o evento antes de processar. Reentrega de evento já concluído
 * ou já em revisão manual não reprocessa; evento em `processing`/`failed`
 * (crash ou erro transitório anterior) é retomado — o fulfillment e o
 * resgate são idempotentes, então retomar é seguro.
 */
export async function claimStripeWebhookEvent(input: {
  eventId: string;
  eventType: string;
  stripeCheckoutSessionId?: string | null;
}): Promise<WebhookEventClaim> {
  if (!(await ensureStripeWebhookSchema())) return { state: "unavailable" };
  try {
    const inserted = await db
      .insert(stripeWebhookEvents)
      .values({
        eventId: input.eventId,
        eventType: input.eventType,
        stripeCheckoutSessionId: input.stripeCheckoutSessionId ?? null,
        status: "processing",
      })
      .onConflictDoNothing({ target: stripeWebhookEvents.eventId })
      .returning({ id: stripeWebhookEvents.id });
    if (inserted.length > 0) return { state: "claimed" };
    const existing = await db.query.stripeWebhookEvents.findFirst({
      where: eq(stripeWebhookEvents.eventId, input.eventId),
      columns: { status: true },
    });
    if (existing?.status === "completed") return { state: "already_completed" };
    if (existing?.status === "manual_review") return { state: "already_manual_review" };
    await db
      .update(stripeWebhookEvents)
      .set({ status: "processing", updatedAt: new Date() })
      .where(eq(stripeWebhookEvents.eventId, input.eventId));
    return { state: "claimed" };
  } catch (error) {
    console.error(
      "[Stripe Webhook] registro de idempotência falhou; seguindo degradado",
      error instanceof Error ? error.message : "erro desconhecido",
    );
    return { state: "unavailable" };
  }
}

export async function finishStripeWebhookEvent(
  eventId: string,
  status: "completed" | "manual_review" | "failed",
  details?: string,
): Promise<void> {
  try {
    if (!(await ensureStripeWebhookSchema())) return;
    await db
      .update(stripeWebhookEvents)
      .set({ status, details: details?.slice(0, 2000) ?? null, updatedAt: new Date() })
      .where(eq(stripeWebhookEvents.eventId, eventId));
  } catch (error) {
    console.error(
      "[Stripe Webhook] não foi possível fechar o registro do evento",
      error instanceof Error ? error.message : "erro desconhecido",
    );
  }
}

export type CouponRedemptionClaim =
  | { state: "claimed" }
  | { state: "already_this_session" }
  | { state: "already_other_session" }
  | { state: "unavailable" };

/**
 * Trava local de 1 resgate por cupom/usuário, gravada ANTES do
 * fulfillment: duas sessões simultâneas com o mesmo cupom não cumprem as
 * duas — a segunda encontra o índice único e cai em revisão manual.
 * Reentrega da mesma sessão reconhece o próprio resgate e continua.
 */
export async function claimCouponRedemption(input: {
  couponId: number;
  userId: number;
  stripeCouponId: string;
  stripeCheckoutSessionId: string;
}): Promise<CouponRedemptionClaim> {
  if (!(await ensureStripeWebhookSchema())) return { state: "unavailable" };
  try {
    const inserted = await db
      .insert(couponRedemptions)
      .values({
        couponId: input.couponId,
        userId: input.userId,
        stripeCouponId: input.stripeCouponId,
        stripeCheckoutSessionId: input.stripeCheckoutSessionId,
      })
      .onConflictDoNothing()
      .returning({ id: couponRedemptions.id });
    if (inserted.length > 0) return { state: "claimed" };
    const existing = await db.query.couponRedemptions.findFirst({
      where: and(
        eq(couponRedemptions.couponId, input.couponId),
        eq(couponRedemptions.userId, input.userId),
      ),
      columns: { stripeCheckoutSessionId: true },
    });
    if (existing?.stripeCheckoutSessionId === input.stripeCheckoutSessionId) {
      return { state: "already_this_session" };
    }
    if (existing) return { state: "already_other_session" };
    // Conflito foi pela sessão (mesma sessão, outro cupom/usuário): não é
    // resgate deste par; trata como outra sessão para revisão manual.
    return { state: "already_other_session" };
  } catch (error) {
    console.error(
      "[Stripe Webhook] trava local de cupom falhou; seguindo com a contagem do Stripe",
      error instanceof Error ? error.message : "erro desconhecido",
    );
    return { state: "unavailable" };
  }
}

import { NextResponse } from "next/server";
import Stripe from "stripe";
import { fulfillCoursePurchase, fulfillMaterialPurchase } from "@/lib/db";
import { db } from "@/lib/db";
import { users, courses, courseOffers, materials, coupons, adminAuditLogs } from "@/drizzle/schema";
import { and, eq, ilike } from "drizzle-orm";
import { sendEmailNotification } from "@/lib/email";
import { isSuperAdminRole, SUPER_ADMIN_EMAIL } from "@/lib/role-capabilities";
import { revokeStripePurchaseAccess } from "@/lib/stripe-refund";
import {
  getStripe,
  getExpectedStripeLivemode,
  countUserCouponRedemptions,
  MAX_COUPON_REDEMPTIONS_PER_USER,
  StripeConfigurationError,
} from "@/lib/stripe";
import {
  isSettledPaymentStatus,
  resolveSessionDiscounts,
  validateCheckoutTotals,
  validateLocalCoupon,
  type CouponDiscount,
} from "@/lib/stripe-coupons";
import { decodeCartMetadata } from "@/lib/cart";
import { linkStripeCustomer } from "@/lib/stripe-customer";
import { paidPriceMatches } from "@/lib/stripe-checkout-guardrails";
import {
  claimCouponRedemption,
  claimStripeWebhookEvent,
  finishStripeWebhookEvent,
} from "@/lib/stripe-webhook-state";

export const runtime = "nodejs";

const EXPECTED_CURRENCY = "brl";

function priceIdOf(price: string | Stripe.Price | null | undefined): string | null {
  if (!price) return null;
  return typeof price === "string" ? price : price.id;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Compra por Payment Link (link avulso do Stripe, sem metadados do site):
 * não há user_id/course_id/material_id para conceder acesso automático, e
 * responder 422 só faz o Stripe reenviar o evento por dias. Em vez disso,
 * registra a compra avulsa na auditoria administrativa (visível em
 * /admin/atividades), alerta o superadmin por e-mail para entrega manual e
 * responde 200. Idempotente por sessão: completed + async_payment_succeeded
 * (Pix) da mesma sessão registram/alertam uma vez só.
 */
async function registerPaymentLinkPurchase(
  session: Stripe.Checkout.Session,
  lineItems: Stripe.ApiList<Stripe.LineItem>,
  eventId: string,
): Promise<void> {
  const paymentLinkId = typeof session.payment_link === "string" ? session.payment_link : session.payment_link?.id ?? null;
  const customerEmail = session.customer_details?.email?.trim() || null;
  const customerName = session.customer_details?.name?.trim() || null;
  const amount = typeof session.amount_total === "number"
    ? (session.amount_total / 100).toLocaleString("pt-BR", { style: "currency", currency: (session.currency || "brl").toUpperCase() })
    : "valor não informado";
  const items = lineItems.data.map((item) => item.description || "item sem descrição").join("; ");
  const details = [
    `Compra por Payment Link sem metadados do site — entrega manual pendente.`,
    `Sessão Stripe: ${session.id}`,
    paymentLinkId ? `Payment Link: ${paymentLinkId}` : null,
    `Valor: ${amount}`,
    items ? `Itens: ${items}` : null,
    customerName ? `Cliente: ${customerName}` : null,
    customerEmail ? `E-mail do cliente: ${customerEmail}` : null,
  ].filter(Boolean).join(" | ");

  const alreadyRegistered = await db.query.adminAuditLogs.findFirst({
    where: and(eq(adminAuditLogs.action, "payment_link_purchase"), ilike(adminAuditLogs.details, `%${session.id}%`)),
  });
  if (alreadyRegistered) return;

  await db.insert(adminAuditLogs).values({
    adminEmail: SUPER_ADMIN_EMAIL,
    action: "payment_link_purchase",
    targetName: customerName,
    targetEmail: customerEmail,
    details,
  });

  console.error("[Stripe Webhook] compra por Payment Link registrada para entrega manual", { eventId, sessionId: session.id, paymentLinkId });
  const emailResult = await sendEmailNotification({
    to: SUPER_ADMIN_EMAIL,
    subject: "Compra por link de pagamento — entrega manual pendente",
    htmlContent: `<div style="font-family:sans-serif;line-height:1.6"><h2>Compra por link de pagamento</h2><p>Uma compra paga por Payment Link chegou sem metadados do site, então nenhum acesso foi liberado automaticamente. Faça a entrega manual (PDF por e-mail) e confira o registro em Admin &gt; Atividades.</p><p>${escapeHtml(details)}</p></div>`,
    textContent: `Compra por Payment Link sem metadados do site — entrega manual pendente. ${details}`,
  });
  if (!emailResult.success) {
    console.error("[Stripe Webhook] alerta por e-mail da compra por Payment Link não enviado (registro na auditoria mantido)", { sessionId: session.id, configured: emailResult.configured });
  }
}

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ error: message, code }, { status, headers: { "Cache-Control": "no-store" } });
}

/** Erro transitório do Stripe (rede/5xx/rate limit): reentrega resolve. */
function isTransientStripeError(error: unknown): boolean {
  const status = (error as { statusCode?: number }).statusCode;
  const type = (error as { type?: string }).type || "";
  return (typeof status === "number" && status >= 500) ||
    type === "StripeConnectionError" || type === "StripeRateLimitError" || type === "StripeAPIError";
}

/**
 * Compra paga que não pode ser cumprida automaticamente por divergência
 * permanente (metadado, valor, cupom, item removido): reentrega do Stripe
 * nunca resolve e só gera loop de 422 por dias, com o aluno pago sem
 * acesso e sem ninguém saber. Em vez disso o caso entra na fila manual —
 * registro em stripe_webhook_events (manual_review), auditoria
 * administrativa visível em /admin/atividades e alerta por e-mail ao
 * superadmin, uma vez por sessão/código — e o webhook responde 200.
 * Erro transitório continua 5xx para o Stripe reentregar.
 */
async function manualReview(input: {
  eventId: string;
  sessionId: string;
  code: string;
  details: string;
  userEmail?: string | null;
  userName?: string | null;
}): Promise<NextResponse> {
  const details = `Compra paga aguardando revisão manual | sessão ${input.sessionId} | ${input.code} | ${input.details}`;
  console.error("[Stripe Webhook] compra paga em revisão manual", {
    eventId: input.eventId, sessionId: input.sessionId, code: input.code,
  });
  try {
    const already = await db.query.adminAuditLogs.findFirst({
      where: and(
        eq(adminAuditLogs.action, "stripe_manual_review"),
        ilike(adminAuditLogs.details, `%${input.sessionId} | ${input.code}%`),
      ),
    });
    if (!already) {
      await db.insert(adminAuditLogs).values({
        adminEmail: SUPER_ADMIN_EMAIL,
        action: "stripe_manual_review",
        targetName: input.userName ?? null,
        targetEmail: input.userEmail ?? null,
        details,
      });
      const emailResult = await sendEmailNotification({
        to: SUPER_ADMIN_EMAIL,
        subject: "Compra paga aguardando revisão manual",
        htmlContent: `<div style="font-family:sans-serif;line-height:1.6"><h2>Compra paga aguardando revisão manual</h2><p>Um pagamento foi confirmado, mas o acesso não pôde ser liberado automaticamente. Confira o caso em Admin &gt; Atividades e libere ou reembolse manualmente.</p><p>${escapeHtml(details)}</p></div>`,
        textContent: `Compra paga aguardando revisão manual. ${details}`,
      });
      if (!emailResult.success) {
        console.error("[Stripe Webhook] alerta de revisão manual não enviado (registro mantido)", { sessionId: input.sessionId });
      }
    }
  } catch (error) {
    console.error("[Stripe Webhook] registro de revisão manual falhou", {
      sessionId: input.sessionId,
      error: error instanceof Error ? error.message : "erro desconhecido",
    });
  }
  await finishStripeWebhookEvent(input.eventId, "manual_review", `${input.code}: ${input.details}`);
  return NextResponse.json({ received: true, manualReview: true, code: input.code });
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!signature || !webhookSecret) {
    return NextResponse.json(
      { error: "O processamento automático do pagamento está temporariamente indisponível.", code: "STRIPE_WEBHOOK_NOT_CONFIGURED" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  let currentEventId: string | null = null;
  try {
    const body = await request.text();
    const stripe = getStripe();
    const event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    currentEventId = event.id;

    // Rejeitar eventos fora do ambiente esperado: um endpoint de teste nunca
    // cumpre compra de produção e vice-versa.
    const expectedLivemode = getExpectedStripeLivemode();
    if (expectedLivemode !== null && event.livemode !== expectedLivemode) {
      console.error("[Stripe Webhook] evento fora do ambiente esperado", {
        eventId: event.id,
        eventType: event.type,
        eventLivemode: event.livemode,
        expectedLivemode,
      });
      return errorResponse(
        "STRIPE_WEBHOOK_LIVEMODE_MISMATCH",
        "O evento recebido não pertence ao ambiente configurado.",
        400,
      );
    }

    // Idempotência por evento: reentrega de evento já concluído ou já em
    // revisão manual não reprocessa; evento interrompido (processing/
    // failed) é retomado com segurança porque fulfillment e resgate de
    // cupom são idempotentes. Sem a tabela (DDL recusado), segue
    // degradado pelo caminho anterior.
    const handledTypes = new Set([
      "checkout.session.completed",
      "checkout.session.async_payment_succeeded",
      "checkout.session.async_payment_failed",
      "charge.refunded",
      "charge.dispute.created",
    ]);
    if (handledTypes.has(event.type)) {
      const eventObject = event.data.object as { id?: string };
      const claim = await claimStripeWebhookEvent({
        eventId: event.id,
        eventType: event.type,
        stripeCheckoutSessionId: event.type.startsWith("checkout.session.") ? eventObject.id ?? null : null,
      });
      if (claim.state === "already_completed" || claim.state === "already_manual_review") {
        return NextResponse.json({ received: true, duplicate: true });
      }
    }

    // Pix e outros métodos assíncronos podem concluir a sessão ainda não
    // paga; a confirmação posterior chega em async_payment_succeeded e
    // precisa passar exatamente pelas mesmas validações e pelo mesmo
    // fulfillment idempotente (por stripeCheckoutSessionId/concessão) do
    // completed. Falha assíncrona nunca concede acesso.
    if (event.type === "checkout.session.async_payment_failed") {
      const failedSession = event.data.object as Stripe.Checkout.Session;
      console.error("[Stripe Webhook] pagamento assíncrono falhou; acesso não concedido", {
        eventId: event.id,
        sessionId: failedSession.id,
        paymentStatus: failedSession.payment_status,
      });
      await finishStripeWebhookEvent(event.id, "completed", "async_payment_failed");
      return NextResponse.json({ received: true });
    }

    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const eventSession = event.data.object as Stripe.Checkout.Session;
      // Liquidada = paga ou, com cupom de 100%, sem pagamento devido e
      // total zero (`no_payment_required`). Qualquer outro estado aguarda
      // a confirmação assíncrona e nunca cumpre.
      if (!isSettledPaymentStatus(eventSession.payment_status, eventSession.amount_total)) {
        await finishStripeWebhookEvent(event.id, "completed", "sessão ainda não liquidada");
        return NextResponse.json({ received: true });
      }

      // Recuperar a sessão e seus itens via API do Stripe (a sessão do evento
      // não traz os line items) e conferir a operação antes de conceder.
      const session = await stripe.checkout.sessions.retrieve(eventSession.id, {
        expand: ["discounts"],
      });
      if (!isSettledPaymentStatus(session.payment_status, session.amount_total)) {
        await finishStripeWebhookEvent(event.id, "completed", "sessão ainda não liquidada");
        return NextResponse.json({ received: true });
      }
      const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 100 });

      const userId = Number(session.metadata?.user_id || session.client_reference_id);
      const courseId = session.metadata?.course_id ? Number(session.metadata.course_id) : null;
      const materialId = session.metadata?.material_id ? Number(session.metadata.material_id) : null;
      const offerId = session.metadata?.offer_id ? Number(session.metadata.offer_id) : null;
      const hasCourse = courseId !== null && Number.isInteger(courseId) && courseId > 0;
      const hasMaterial = materialId !== null && Number.isInteger(materialId) && materialId > 0;
      const cartItems = decodeCartMetadata(session.metadata?.cart_items);
      const purchaseItems = cartItems.length ? cartItems : hasCourse && courseId ? [{kind:"course" as const,id:courseId,offerId,priceCents:null}] : hasMaterial && materialId ? [{kind:"material" as const,id:materialId,offerId:null,priceCents:null}] : [];

      if (
        !Number.isInteger(userId) || userId <= 0 ||
        purchaseItems.length === 0 ||
        (offerId !== null && (!Number.isInteger(offerId) || offerId <= 0))
      ) {
        // Payment Link não carrega metadados do site: registrar + alertar e
        // responder 200, sem loop de reenvio por 422 (entrega é manual).
        if (session.payment_link) {
          await registerPaymentLinkPurchase(session, lineItems, event.id);
          await finishStripeWebhookEvent(event.id, "completed", "payment_link_purchase");
          return NextResponse.json({ received: true, paymentLinkPurchase: true });
        }
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_METADATA_INVALID",
          details: "metadados da compra incompletos ou inválidos",
          userEmail: session.customer_details?.email ?? null,
          userName: session.customer_details?.name ?? null,
        });
      }

      // Destinatário: o usuário dos metadados precisa existir e bater com o
      // cliente da sessão (e-mail e client_reference_id, quando presentes).
      const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
      if (!user) {
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_METADATA_INVALID",
          details: `destinatário user_id=${userId} não encontrado`,
          userEmail: session.customer_details?.email ?? null,
          userName: session.customer_details?.name ?? null,
        });
      }
      const clientReferenceId = session.client_reference_id ? Number(session.client_reference_id) : null;
      if (clientReferenceId !== null && clientReferenceId !== userId) {
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_METADATA_INVALID",
          details: `client_reference_id=${clientReferenceId} diverge do user_id=${userId}`,
          userEmail: user.email, userName: user.name,
        });
      }
      const sessionEmail = session.customer_details?.email?.trim().toLowerCase() || null;
      const metadataEmail = session.metadata?.customer_email?.trim().toLowerCase() || null;
      if (metadataEmail && user.email && metadataEmail !== user.email.trim().toLowerCase()) {
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_METADATA_INVALID",
          details: "e-mail dos metadados diverge do usuário da compra",
          userEmail: user.email, userName: user.name,
        });
      }
      if (sessionEmail && user.email && sessionEmail !== user.email.trim().toLowerCase()) {
        // E-mail informado na página do Stripe pode divergir do cadastro;
        // a sessão foi criada pelo servidor para este user_id (e
        // client_reference_id confere), então a compra paga cumpre e a
        // divergência fica só registrada.
        console.error("[Stripe Webhook] e-mail do cliente diverge do cadastro; cumprindo pelo user_id da sessão", { eventId: event.id, sessionId: session.id, userId });
      }

      // Valor, moeda e itens: quantidade 1 por item, moeda BRL.
      // Subtotal/desconto/total são recalculados e conferidos abaixo; total
      // zero só passa com desconto integral de cupom local validado.
      // Divergência permanente de compra paga vai para a fila manual
      // (manualReview), nunca para loop de reentrega.
      const amountDiscount = session.total_details?.amount_discount ?? (session.discounts?.length ? null : 0);
      if (
        session.currency !== EXPECTED_CURRENCY ||
        !Number.isInteger(session.amount_total) || (session.amount_total as number) < 0 ||
        !Number.isInteger(session.amount_subtotal) || (session.amount_subtotal as number) <= 0 ||
        !Number.isInteger(amountDiscount) || (amountDiscount as number) < 0
      ) {
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_AMOUNT_MISMATCH",
          details: `moeda/valores inesperados (currency=${session.currency}, subtotal=${session.amount_subtotal}, desconto=${amountDiscount}, total=${session.amount_total})`,
          userEmail: user.email, userName: user.name,
        });
      }
      if (lineItems.data.length !== purchaseItems.length) {
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_AMOUNT_MISMATCH",
          details: `número de itens divergente (sessão=${lineItems.data.length}, esperado=${purchaseItems.length})`,
          userEmail: user.email, userName: user.name,
        });
      }
      const lineItem = lineItems.data[0];
      const sumItems = (field: "amount_subtotal"|"amount_discount"|"amount_total") => lineItems.data.reduce((sum,item)=>sum+(item[field]||0),0);
      if (lineItems.data.some(item=>item.quantity!==1||item.currency!==EXPECTED_CURRENCY) || sumItems("amount_subtotal")!==session.amount_subtotal || sumItems("amount_discount")!==amountDiscount || sumItems("amount_total")!==session.amount_total) {
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_AMOUNT_MISMATCH",
          details: "quantidade, moeda ou valores dos itens divergentes",
          userEmail: user.email, userName: user.name,
        });
      }

      // Subtotal esperado: snapshot gravado pelo checkout nos metadados
      // (`expected_subtotal_cents`/`expected_currency`). Sessões anteriores
      // aos metadados usam o preço unitário; sem nenhuma das duas fontes,
      // revisão manual. O snapshot é a referência da compra paga: rotação
      // de preço depois do checkout não recusa o que já foi pago pelo
      // valor exibido.
      const metadataSubtotalRaw = session.metadata?.expected_subtotal_cents;
      const metadataSubtotal = metadataSubtotalRaw === undefined ? null : Number(metadataSubtotalRaw);
      const unitAmount = lineItem.price && typeof lineItem.price === "object" ? lineItem.price.unit_amount : null;
      if (
        (session.metadata?.expected_currency !== undefined && session.metadata.expected_currency !== EXPECTED_CURRENCY) ||
        (metadataSubtotal !== null && (!Number.isInteger(metadataSubtotal) || metadataSubtotal <= 0)) ||
        (metadataSubtotal !== null && purchaseItems.length === 1 && unitAmount !== null && metadataSubtotal !== unitAmount)
      ) {
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_AMOUNT_MISMATCH",
          details: `subtotal esperado divergente (metadados=${metadataSubtotal}, unitário=${unitAmount})`,
          userEmail: user.email, userName: user.name,
        });
      }
      const expectedSubtotalCents = metadataSubtotal ?? unitAmount;
      if (expectedSubtotalCents === null) {
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_AMOUNT_MISMATCH",
          details: "sem subtotal esperado para conferir",
          userEmail: user.email, userName: user.name,
        });
      }

      // Cupom privado: o desconto aplicado (digitado na página do Stripe via
      // promotion code) precisa resolver para um cupom local, não expirado
      // na criação da sessão e com percentual/valor idênticos. Cupom
      // estranho, divergente ou múltiplo vai para revisão manual; erro
      // transitório do Stripe relança para reentrega.
      let resolvedDiscounts;
      try {
        resolvedDiscounts = await resolveSessionDiscounts(stripe, session);
      } catch (error) {
        if (isTransientStripeError(error)) throw error;
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_COUPON_INVALID",
          details: "desconto da sessão não resolvível",
          userEmail: user.email, userName: user.name,
        });
      }
      let validatedDiscount: CouponDiscount | null = null;
      let validatedLocalCoupon: typeof coupons.$inferSelect | null = null;
      if (resolvedDiscounts.length > 1) {
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_COUPON_INVALID",
          details: `múltiplos descontos na sessão (${resolvedDiscounts.length})`,
          userEmail: user.email, userName: user.name,
        });
      }
      if (resolvedDiscounts.length === 1) {
        const [resolved] = resolvedDiscounts;
        const localCoupon = await db.query.coupons.findFirst({
          where: eq(coupons.stripeCouponId, resolved.couponId),
        });
        if (!localCoupon) {
          return manualReview({
            eventId: event.id, sessionId: session.id, code: "STRIPE_COUPON_INVALID",
            details: `cupom sem registro local (${resolved.couponId})`,
            userEmail: user.email, userName: user.name,
          });
        }
        let stripeCoupon;
        try {
          stripeCoupon = await stripe.coupons.retrieve(resolved.couponId);
        } catch (error) {
          if (isTransientStripeError(error)) throw error;
          return manualReview({
            eventId: event.id, sessionId: session.id, code: "STRIPE_COUPON_INVALID",
            details: `cupom local sem correspondente no Stripe (${resolved.couponId})`,
            userEmail: user.email, userName: user.name,
          });
        }
        let validation = validateLocalCoupon({
          local: localCoupon,
          stripeCoupon,
          promotionCode: resolved.promotionCode,
          sessionCreatedAtSeconds: session.created,
        });
        if (!validation.ok && validation.reason === "local_inactive") {
          // Cupom desativado DEPOIS do pagamento (ou depois da criação da
          // sessão, que expira em ~2h): o desconto foi aplicado no Stripe
          // enquanto válido e a compra já foi paga — honrar se todo o
          // resto conferir, em vez de prender o aluno em revisão manual.
          validation = validateLocalCoupon({
            local: { ...localCoupon, active: true },
            stripeCoupon,
            promotionCode: resolved.promotionCode,
            sessionCreatedAtSeconds: session.created,
          });
          if (validation.ok) {
            console.error("[Stripe Webhook] cupom desativado após a sessão; compra paga honrada", { eventId: event.id, sessionId: session.id, stripeCouponId: resolved.couponId });
          }
        }
        if (!validation.ok) {
          return manualReview({
            eventId: event.id, sessionId: session.id, code: "STRIPE_COUPON_INVALID",
            details: `cupom local divergente do aplicado (${validation.reason})`,
            userEmail: user.email, userName: user.name,
          });
        }
        validatedDiscount = validation.discount;
        validatedLocalCoupon = localCoupon;
      }

      // Recalcular subtotal/desconto/total: sem cupom validado, qualquer
      // desconto é estranho; com cupom, o desconto precisa ser exatamente o
      // percentual/valor local sobre o subtotal esperado.
      const totals = validateCheckoutTotals({
        expectedSubtotalCents,
        amountSubtotal: session.amount_subtotal,
        amountDiscount,
        amountTotal: session.amount_total,
        discount: validatedDiscount,
        discountCount: resolvedDiscounts.length,
      });
      if (!totals.ok) {
        return manualReview({
          eventId: event.id, sessionId: session.id, code: "STRIPE_AMOUNT_MISMATCH",
          details: `totais divergem do recálculo (${totals.reason})`,
          userEmail: user.email, userName: user.name,
        });
      }

      // Customer estável: vincula o Customer da sessão ao usuário se ele
      // ainda não tiver um (sessões antigas guest); nunca sobrescreve o
      // vínculo estável existente.
      const stripeCustomerId = typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;
      if (stripeCustomerId && !user.stripeCustomerId) {
        await linkStripeCustomer(userId, stripeCustomerId);
      }

      // Limite de 1 resgate por cupom/usuário, em duas camadas:
      // 1) retaguarda histórica no Stripe (resgates anteriores à tabela
      //    local, incluindo Customers guest antigos do mesmo e-mail);
      // 2) trava local única (coupon_redemptions), gravada antes do
      //    fulfillment — sessões simultâneas não cumprem as duas.
      if (validatedLocalCoupon && resolvedDiscounts.length === 1) {
        const [resolved] = resolvedDiscounts;
        const priorRedemptions = await countUserCouponRedemptions(stripe, {
          stripeCustomerId: user.stripeCustomerId || stripeCustomerId,
          userEmail: user.email,
          stripeCouponId: resolved.couponId,
          excludeSessionId: session.id,
        });
        if (priorRedemptions >= MAX_COUPON_REDEMPTIONS_PER_USER) {
          return manualReview({
            eventId: event.id, sessionId: session.id, code: "STRIPE_COUPON_LIMIT_EXCEEDED",
            details: `cupom já resgatado por este usuário (${priorRedemptions} resgate(s) anterior(es) no Stripe)`,
            userEmail: user.email, userName: user.name,
          });
        }
        const claim = await claimCouponRedemption({
          couponId: validatedLocalCoupon.id,
          userId,
          stripeCouponId: resolved.couponId,
          stripeCheckoutSessionId: session.id,
        });
        if (claim.state === "already_other_session") {
          return manualReview({
            eventId: event.id, sessionId: session.id, code: "STRIPE_COUPON_LIMIT_EXCEEDED",
            details: "cupom já resgatado por este usuário em outra sessão (trava local)",
            userEmail: user.email, userName: user.name,
          });
        }
      }

      // Pré-validar TODOS os itens antes de cumprir qualquer um: item
      // removido/preço divergente/oferta restrita não deixa fulfillment
      // parcial silencioso — vai inteiro para revisão manual. Preço aceito
      // é o stripePriceId atual OU o snapshot da criação da sessão
      // (rotação de preço não recusa compra paga).
      type FulfillmentPlan =
        | { kind: "course"; courseId: number; offerId: number | null }
        | { kind: "material"; materialId: number };
      const plan: FulfillmentPlan[] = [];
      for (const [index, purchaseItem] of purchaseItems.entries()) {
        const itemLine = lineItems.data[index];
        const itemUnitAmount = itemLine.price && typeof itemLine.price === "object" ? itemLine.price.unit_amount : null;
        const snapshotCents = purchaseItem.priceCents ?? (purchaseItems.length === 1 ? expectedSubtotalCents : null);
        if (purchaseItem.kind === "course") {
          const course = await db.query.courses.findFirst({ where: eq(courses.id, purchaseItem.id) });
          if (!course || course.deletedAt) {
            return manualReview({
              eventId: event.id, sessionId: session.id, code: "STRIPE_METADATA_INVALID",
              details: `curso da compra não encontrado ou removido (id=${purchaseItem.id})`,
              userEmail: user.email, userName: user.name,
            });
          }
          if (!paidPriceMatches({ lineItemPriceId: priceIdOf(itemLine.price), lineItemUnitAmountCents: itemUnitAmount, currentStripePriceId: course.stripePriceId, snapshotUnitAmountCents: snapshotCents })) {
            return manualReview({
              eventId: event.id, sessionId: session.id, code: "STRIPE_AMOUNT_MISMATCH",
              details: `preço cobrado diverge do curso e do snapshot (curso=${course.id})`,
              userEmail: user.email, userName: user.name,
            });
          }
          if (purchaseItem.offerId !== null) {
            const offer = await db.query.courseOffers.findFirst({ where: and(eq(courseOffers.id, purchaseItem.offerId), eq(courseOffers.courseId, course.id)) });
            if (!offer || offer.deletedAt) {
              return manualReview({
                eventId: event.id, sessionId: session.id, code: "STRIPE_METADATA_INVALID",
                details: `oferta da compra não encontrada ou removida (id=${purchaseItem.offerId})`,
                userEmail: user.email, userName: user.name,
              });
            }
            if (offer.sourceExternalClassId !== null && user.role !== "admin" && !isSuperAdminRole(user.role)) {
              return manualReview({
                eventId: event.id, sessionId: session.id, code: "STRIPE_OFFER_RESTRICTED",
                details: `turma externa não aceita autoinscrição (oferta=${offer.id})`,
                userEmail: user.email, userName: user.name,
              });
            }
          }
          plan.push({ kind: "course", courseId: course.id, offerId: purchaseItem.offerId });
        } else {
          const material = await db.query.materials.findFirst({ where: eq(materials.id, purchaseItem.id) });
          if (!material || material.deletedAt) {
            return manualReview({
              eventId: event.id, sessionId: session.id, code: "STRIPE_METADATA_INVALID",
              details: `material da compra não encontrado ou removido (id=${purchaseItem.id})`,
              userEmail: user.email, userName: user.name,
            });
          }
          if (!paidPriceMatches({ lineItemPriceId: priceIdOf(itemLine.price), lineItemUnitAmountCents: itemUnitAmount, currentStripePriceId: material.stripePriceId, snapshotUnitAmountCents: snapshotCents })) {
            return manualReview({
              eventId: event.id, sessionId: session.id, code: "STRIPE_AMOUNT_MISMATCH",
              details: `valor cobrado diverge do material e do snapshot (material=${material.id})`,
              userEmail: user.email, userName: user.name,
            });
          }
          plan.push({ kind: "material", materialId: material.id });
        }
      }

      // Fulfillment idempotente por item: se um item falhar no meio
      // (erro transitório), o evento fica `failed`, o Stripe reentrega e
      // os itens já cumpridos são no-op — estado recuperável sem
      // duplicar acesso.
      for (const step of plan) {
        if (step.kind === "course") {
          await fulfillCoursePurchase({ userId, courseId: step.courseId, offerId: step.offerId, stripeCheckoutSessionId: purchaseItems.length>1 ? `${session.id}#c${step.courseId}` : session.id, stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id, stripeCustomerId });
        } else {
          await fulfillMaterialPurchase({ userId, materialId: step.materialId, stripeCheckoutSessionId: session.id, stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id, stripeCustomerId });
        }
      }
      if (session.metadata?.contract_accepted_at) {
        const already = await db.query.adminAuditLogs.findFirst({ where: and(eq(adminAuditLogs.action, "contract_accepted"), ilike(adminAuditLogs.details, `%${session.id}%`)) });
        if (!already) await db.insert(adminAuditLogs).values({ adminEmail: user.email || SUPER_ADMIN_EMAIL, action: "contract_accepted", targetName: user.name, targetEmail: user.email, details: `Contrato aceito pelo aluno | sessão ${session.id} | versão ${session.metadata.contract_version || ""} | aceito em ${session.metadata.contract_accepted_at} | itens ${purchaseItems.map(i=>`${i.kind}:${i.id}`).join(",")}` });
      }
      await finishStripeWebhookEvent(event.id, "completed", `fulfillment de ${plan.length} item(ns)`);
    }

    // Reembolso integral ou disputa (chargeback): revoga o acesso daquela
    // compra. Reembolso parcial não revoga (o aluno pagou o restante).
    if (event.type === "charge.refunded" || event.type === "charge.dispute.created") {
      const object = event.data.object as Stripe.Charge | Stripe.Dispute;
      const paymentIntentId =
        typeof object.payment_intent === "string"
          ? object.payment_intent
          : object.payment_intent?.id ?? null;
      const isFullRefund =
        event.type === "charge.dispute.created" ||
        ((object as Stripe.Charge).amount_refunded ?? 0) >= (object as Stripe.Charge).amount;
      if (paymentIntentId && isFullRefund) {
        const sessions = await stripe.checkout.sessions.list({
          payment_intent: paymentIntentId,
          limit: 10,
        });
        for (const checkoutSession of sessions.data) {
          const offerId = checkoutSession.metadata?.offer_id
            ? Number(checkoutSession.metadata.offer_id)
            : null;
          const cartOfferIds = decodeCartMetadata(checkoutSession.metadata?.cart_items).map(i=>i.offerId).filter((v): v is number => !!v);
          await revokeStripePurchaseAccess({
            stripeCheckoutSessionId: checkoutSession.id,
            stripePaymentIntentId: paymentIntentId,
            offerId: offerId && Number.isInteger(offerId) && offerId > 0 ? offerId : null,
            offerIds: cartOfferIds,
            eventType: event.type,
          });
        }
        if (sessions.data.length === 0) {
          console.error("[Stripe Webhook] reembolso/disputa sem sessão de checkout localizada", {
            eventId: event.id,
            eventType: event.type,
            paymentIntentId,
          });
        }
      }
    }

    await finishStripeWebhookEvent(event.id, "completed");
    return NextResponse.json({ received: true });
  } catch (error) {
    if (error instanceof StripeConfigurationError) {
      return NextResponse.json({ error: "O processamento automático do pagamento está temporariamente indisponível.", code: error.code }, { status: error.status });
    }
    // Erro transitório: evento marcado failed e resposta 5xx para o
    // Stripe reentregar; a retomada é idempotente.
    const failedEventId = currentEventId;
    if (failedEventId) await finishStripeWebhookEvent(failedEventId, "failed", error instanceof Error ? error.message : "erro desconhecido");
    const message = error instanceof Stripe.errors.StripeSignatureVerificationError ? "A assinatura do webhook não foi validada." : "Webhook inválido.";
    const code = error instanceof Stripe.errors.StripeSignatureVerificationError ? "STRIPE_WEBHOOK_SIGNATURE_INVALID" : "STRIPE_WEBHOOK_PROCESSING_FAILED";
    console.error("[Stripe Webhook] verification or processing failed", { code, message });
    return NextResponse.json({ error: message, code }, { status: code === "STRIPE_WEBHOOK_SIGNATURE_INVALID" ? 400 : 502 });
  }
}

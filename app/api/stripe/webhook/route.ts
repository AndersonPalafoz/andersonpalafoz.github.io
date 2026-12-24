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

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!signature || !webhookSecret) {
    return NextResponse.json(
      { error: "O processamento automático do pagamento está temporariamente indisponível.", code: "STRIPE_WEBHOOK_NOT_CONFIGURED" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const body = await request.text();
    const stripe = getStripe();
    const event = stripe.webhooks.constructEvent(body, signature, webhookSecret);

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
        return NextResponse.json({ received: true });
      }

      // Recuperar a sessão e seus itens via API do Stripe (a sessão do evento
      // não traz os line items) e conferir a operação antes de conceder.
      const session = await stripe.checkout.sessions.retrieve(eventSession.id, {
        expand: ["discounts"],
      });
      if (!isSettledPaymentStatus(session.payment_status, session.amount_total)) {
        return NextResponse.json({ received: true });
      }
      const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 100 });

      const userId = Number(session.metadata?.user_id || session.client_reference_id);
      const courseId = session.metadata?.course_id ? Number(session.metadata.course_id) : null;
      const materialId = session.metadata?.material_id ? Number(session.metadata.material_id) : null;
      const offerId = session.metadata?.offer_id ? Number(session.metadata.offer_id) : null;
      const hasCourse = courseId !== null && Number.isInteger(courseId) && courseId > 0;
      const hasMaterial = materialId !== null && Number.isInteger(materialId) && materialId > 0;

      if (
        !Number.isInteger(userId) || userId <= 0 ||
        (hasCourse === hasMaterial) ||
        (offerId !== null && (!Number.isInteger(offerId) || offerId <= 0))
      ) {
        // Payment Link não carrega metadados do site: registrar + alertar e
        // responder 200, sem loop de reenvio por 422 (entrega é manual).
        if (session.payment_link) {
          await registerPaymentLinkPurchase(session, lineItems, event.id);
          return NextResponse.json({ received: true, paymentLinkPurchase: true });
        }
        console.error("[Stripe Webhook] completed session missing valid purchase metadata", { eventId: event.id, sessionId: session.id });
        return errorResponse(
          "STRIPE_METADATA_INVALID",
          "O pagamento foi recebido, mas os metadados da compra estão incompletos.",
          422,
        );
      }

      // Destinatário: o usuário dos metadados precisa existir e bater com o
      // cliente da sessão (e-mail e client_reference_id, quando presentes).
      const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
      if (!user) {
        console.error("[Stripe Webhook] usuário dos metadados não encontrado", { eventId: event.id, sessionId: session.id, userId });
        return errorResponse(
          "STRIPE_METADATA_INVALID",
          "O pagamento foi recebido, mas o destinatário não foi encontrado.",
          422,
        );
      }
      const clientReferenceId = session.client_reference_id ? Number(session.client_reference_id) : null;
      if (clientReferenceId !== null && clientReferenceId !== userId) {
        console.error("[Stripe Webhook] client_reference_id diverge do user_id dos metadados", { eventId: event.id, sessionId: session.id, userId, clientReferenceId });
        return errorResponse(
          "STRIPE_METADATA_INVALID",
          "O pagamento foi recebido, mas os dados do destinatário divergem.",
          422,
        );
      }
      const sessionEmail = session.customer_details?.email?.trim().toLowerCase() || null;
      if (sessionEmail && user.email && sessionEmail !== user.email.trim().toLowerCase()) {
        console.error("[Stripe Webhook] e-mail do cliente diverge do usuário dos metadados", { eventId: event.id, sessionId: session.id, userId });
        return errorResponse(
          "STRIPE_METADATA_INVALID",
          "O pagamento foi recebido, mas os dados do destinatário divergem.",
          422,
        );
      }

      // Valor, moeda e itens: exatamente 1 item, quantidade 1, moeda BRL.
      // Subtotal/desconto/total são recalculados e conferidos abaixo; total
      // zero só passa com desconto integral de cupom local validado.
      const amountDiscount = session.total_details?.amount_discount ?? (session.discounts?.length ? null : 0);
      if (
        session.currency !== EXPECTED_CURRENCY ||
        !Number.isInteger(session.amount_total) || (session.amount_total as number) < 0 ||
        !Number.isInteger(session.amount_subtotal) || (session.amount_subtotal as number) <= 0 ||
        !Number.isInteger(amountDiscount) || (amountDiscount as number) < 0
      ) {
        console.error("[Stripe Webhook] moeda ou valores da sessão inesperados", { eventId: event.id, sessionId: session.id, currency: session.currency, amountSubtotal: session.amount_subtotal, amountDiscount, amountTotal: session.amount_total });
        return errorResponse(
          "STRIPE_AMOUNT_MISMATCH",
          "O pagamento foi recebido, mas o valor ou a moeda divergem do esperado.",
          422,
        );
      }
      if (lineItems.data.length !== 1) {
        console.error("[Stripe Webhook] número de itens inesperado na sessão", { eventId: event.id, sessionId: session.id, itemCount: lineItems.data.length });
        return errorResponse(
          "STRIPE_AMOUNT_MISMATCH",
          "O pagamento foi recebido, mas os itens da compra divergem do esperado.",
          422,
        );
      }
      const [lineItem] = lineItems.data;
      if (
        lineItem.quantity !== 1 ||
        lineItem.currency !== EXPECTED_CURRENCY ||
        lineItem.amount_subtotal !== session.amount_subtotal ||
        lineItem.amount_discount !== amountDiscount ||
        lineItem.amount_total !== session.amount_total
      ) {
        console.error("[Stripe Webhook] quantidade, moeda ou valores dos itens divergentes", { eventId: event.id, sessionId: session.id, quantity: lineItem.quantity, currency: lineItem.currency, itemSubtotal: lineItem.amount_subtotal, itemDiscount: lineItem.amount_discount, itemTotal: lineItem.amount_total, amountSubtotal: session.amount_subtotal, amountDiscount, amountTotal: session.amount_total });
        return errorResponse(
          "STRIPE_AMOUNT_MISMATCH",
          "O pagamento foi recebido, mas o valor ou a moeda divergem do esperado.",
          422,
        );
      }

      // Subtotal esperado: metadados gravados pelo checkout
      // (`expected_subtotal_cents`/`expected_currency`), conferidos contra o
      // preço unitário do item. Sessões anteriores aos metadados usam o
      // preço unitário; sem nenhuma das duas fontes, recusar.
      const metadataSubtotalRaw = session.metadata?.expected_subtotal_cents;
      const metadataSubtotal = metadataSubtotalRaw === undefined ? null : Number(metadataSubtotalRaw);
      const unitAmount = lineItem.price && typeof lineItem.price === "object" ? lineItem.price.unit_amount : null;
      if (
        (session.metadata?.expected_currency !== undefined && session.metadata.expected_currency !== EXPECTED_CURRENCY) ||
        (metadataSubtotal !== null && (!Number.isInteger(metadataSubtotal) || metadataSubtotal <= 0)) ||
        (metadataSubtotal !== null && unitAmount !== null && metadataSubtotal !== unitAmount)
      ) {
        console.error("[Stripe Webhook] subtotal esperado divergente", { eventId: event.id, sessionId: session.id, metadataSubtotal, unitAmount });
        return errorResponse(
          "STRIPE_AMOUNT_MISMATCH",
          "O pagamento foi recebido, mas o valor ou a moeda divergem do esperado.",
          422,
        );
      }
      const expectedSubtotalCents = metadataSubtotal ?? unitAmount;
      if (expectedSubtotalCents === null) {
        console.error("[Stripe Webhook] sem subtotal esperado para conferir", { eventId: event.id, sessionId: session.id });
        return errorResponse(
          "STRIPE_AMOUNT_MISMATCH",
          "O pagamento foi recebido, mas o valor ou a moeda divergem do esperado.",
          422,
        );
      }

      // Cupom privado: o desconto aplicado (digitado na página do Stripe via
      // promotion code) precisa resolver para um cupom local ativo, não
      // expirado na criação da sessão e com percentual/valor idênticos.
      // Cupom estranho (criado direto no Stripe), divergente ou múltiplo
      // recusa o cumprimento para revisão manual.
      let resolvedDiscounts;
      try {
        resolvedDiscounts = await resolveSessionDiscounts(stripe, session);
      } catch (error) {
        console.error("[Stripe Webhook] desconto da sessão não resolvível; cumprimento recusado", { eventId: event.id, sessionId: session.id, error: error instanceof Error ? error.message : "erro desconhecido" });
        return errorResponse(
          "STRIPE_COUPON_INVALID",
          "O pagamento foi recebido, mas o desconto aplicado não pôde ser validado. O caso será revisado manualmente.",
          422,
        );
      }
      let validatedDiscount: CouponDiscount | null = null;
      if (resolvedDiscounts.length > 1) {
        console.error("[Stripe Webhook] múltiplos descontos na sessão; cumprimento recusado", { eventId: event.id, sessionId: session.id, discountCount: resolvedDiscounts.length });
        return errorResponse(
          "STRIPE_COUPON_INVALID",
          "O pagamento foi recebido, mas o desconto aplicado não pôde ser validado. O caso será revisado manualmente.",
          422,
        );
      }
      if (resolvedDiscounts.length === 1) {
        const [resolved] = resolvedDiscounts;
        const localCoupon = await db.query.coupons.findFirst({
          where: eq(coupons.stripeCouponId, resolved.couponId),
        });
        if (!localCoupon) {
          console.error("[Stripe Webhook] cupom estranho sem registro local; cumprimento recusado", { eventId: event.id, sessionId: session.id, stripeCouponId: resolved.couponId });
          return errorResponse(
            "STRIPE_COUPON_INVALID",
            "O pagamento foi recebido, mas o desconto aplicado não é um cupom válido desta plataforma. O caso será revisado manualmente.",
            422,
          );
        }
        let stripeCoupon;
        try {
          stripeCoupon = await stripe.coupons.retrieve(resolved.couponId);
        } catch (error) {
          console.error("[Stripe Webhook] cupom local sem correspondente no Stripe; cumprimento recusado", { eventId: event.id, sessionId: session.id, stripeCouponId: resolved.couponId, error: error instanceof Error ? error.message : "erro desconhecido" });
          return errorResponse(
            "STRIPE_COUPON_INVALID",
            "O pagamento foi recebido, mas o desconto aplicado não pôde ser validado. O caso será revisado manualmente.",
            422,
          );
        }
        const validation = validateLocalCoupon({
          local: localCoupon,
          stripeCoupon,
          promotionCode: resolved.promotionCode,
          sessionCreatedAtSeconds: session.created,
        });
        if (!validation.ok) {
          console.error("[Stripe Webhook] cupom local divergente do aplicado; cumprimento recusado", { eventId: event.id, sessionId: session.id, stripeCouponId: resolved.couponId, reason: validation.reason });
          return errorResponse(
            "STRIPE_COUPON_INVALID",
            "O pagamento foi recebido, mas o desconto aplicado não é um cupom válido desta plataforma. O caso será revisado manualmente.",
            422,
          );
        }
        validatedDiscount = validation.discount;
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
        console.error("[Stripe Webhook] totais da sessão divergem do recálculo", { eventId: event.id, sessionId: session.id, reason: totals.reason, expectedSubtotalCents, amountSubtotal: session.amount_subtotal, amountDiscount, amountTotal: session.amount_total });
        return errorResponse(
          "STRIPE_AMOUNT_MISMATCH",
          "O pagamento foi recebido, mas o valor ou a moeda divergem do esperado.",
          422,
        );
      }

      // Limite por cliente no cupom: se o usuário já resgatou este cupom em
      // sessão liquidada anterior (paga ou integral sem pagamento), NÃO
      // cumprir — o caso precisa de revisão manual. O limite global é
      // aplicado pelo próprio Stripe no resgate.
      const stripeCustomerId = typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;
      for (const resolved of resolvedDiscounts) {
        const priorRedemptions = await countUserCouponRedemptions(stripe, {
          stripeCustomerId,
          userEmail: user.email,
          stripeCouponId: resolved.couponId,
          excludeSessionId: session.id,
        });
        if (priorRedemptions >= MAX_COUPON_REDEMPTIONS_PER_USER) {
          console.error("[Stripe Webhook] cupom já resgatado por este usuário; cumprimento recusado", { eventId: event.id, sessionId: session.id, userId, stripeCouponId: resolved.couponId, priorRedemptions });
          return errorResponse(
            "STRIPE_COUPON_LIMIT_EXCEEDED",
            "O pagamento foi recebido, mas este cupom já havia sido usado por você. O caso será revisado manualmente.",
            422,
          );
        }
      }

      if (hasCourse && courseId !== null) {
        const course = await db.query.courses.findFirst({ where: eq(courses.id, courseId) });
        if (!course || course.deletedAt) {
          console.error("[Stripe Webhook] curso dos metadados não encontrado", { eventId: event.id, sessionId: session.id, courseId });
          return errorResponse(
            "STRIPE_METADATA_INVALID",
            "O pagamento foi recebido, mas o curso da compra não foi encontrado.",
            422,
          );
        }
        // O preço cobrado precisa ser o preço configurado do curso: o line
        // item tem que referenciar o stripePriceId armazenado. Sem ele não
        // há como conferir o preço — recusar em vez de conceder às cegas.
        const chargedPriceId = priceIdOf(lineItem.price);
        if (!course.stripePriceId || chargedPriceId !== course.stripePriceId) {
          console.error("[Stripe Webhook] preço cobrado diverge do preço configurado do curso", { eventId: event.id, sessionId: session.id, courseId, chargedPriceId, expectedPriceId: course.stripePriceId });
          return errorResponse(
            "STRIPE_AMOUNT_MISMATCH",
            "O pagamento foi recebido, mas o preço cobrado diverge do preço do curso.",
            422,
          );
        }

        if (offerId !== null) {
          const offer = await db.query.courseOffers.findFirst({
            where: and(eq(courseOffers.id, offerId), eq(courseOffers.courseId, course.id)),
          });
          if (!offer || offer.deletedAt) {
            console.error("[Stripe Webhook] oferta dos metadados não encontrada", { eventId: event.id, sessionId: session.id, courseId, offerId });
            return errorResponse(
              "STRIPE_METADATA_INVALID",
              "O pagamento foi recebido, mas a oferta da compra não foi encontrada.",
              422,
            );
          }
          // Defesa em profundidade da restrição de turma externa: mesmo que a
          // sessão tenha sido criada antes da checagem no checkout, um
          // usuário sem privilégio não entra na turma externa pelo webhook.
          if (offer.sourceExternalClassId !== null && user.role !== "admin" && !isSuperAdminRole(user.role)) {
            console.error("[Stripe Webhook] compra de oferta de turma externa por usuário sem privilégio", { eventId: event.id, sessionId: session.id, userId, offerId });
            return errorResponse(
              "STRIPE_OFFER_RESTRICTED",
              "O pagamento foi recebido, mas turmas externas não aceitam autoinscrição. O caso será revisado manualmente.",
              422,
            );
          }
        }

        await fulfillCoursePurchase({
          userId,
          courseId,
          offerId,
          stripeCheckoutSessionId: session.id,
          stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id,
          stripeCustomerId,
        });
      } else if (hasMaterial && materialId !== null) {
        const material = await db.query.materials.findFirst({ where: eq(materials.id, materialId) });
        if (!material || material.deletedAt) {
          console.error("[Stripe Webhook] material dos metadados não encontrado", { eventId: event.id, sessionId: session.id, materialId });
          return errorResponse(
            "STRIPE_METADATA_INVALID",
            "O pagamento foi recebido, mas o material da compra não foi encontrado.",
            422,
          );
        }
        // O preço cobrado precisa ser o preço configurado do material: o
        // line item tem que referenciar o stripePriceId armazenado, criado
        // a partir do preço cadastrado daquele material — mesmo padrão dos
        // cursos. Sem ele não há como conferir o preço — recusar em vez de
        // conceder às cegas. O total pago pode ser menor que o preço cheio
        // quando há cupom; o desconto é calculado pelo próprio Stripe e o
        // total já foi conferido acima contra a soma dos itens.
        const chargedPriceId = priceIdOf(lineItem.price);
        if (!material.stripePriceId || chargedPriceId !== material.stripePriceId) {
          console.error("[Stripe Webhook] preço cobrado diverge do preço configurado do material", { eventId: event.id, sessionId: session.id, materialId, chargedPriceId, expectedPriceId: material.stripePriceId });
          return errorResponse(
            "STRIPE_AMOUNT_MISMATCH",
            "O pagamento foi recebido, mas o valor cobrado diverge do preço do material.",
            422,
          );
        }

        await fulfillMaterialPurchase({
          userId,
          materialId,
          stripeCheckoutSessionId: session.id,
          stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id,
          stripeCustomerId,
        });
      }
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
          await revokeStripePurchaseAccess({
            stripeCheckoutSessionId: checkoutSession.id,
            stripePaymentIntentId: paymentIntentId,
            offerId: offerId && Number.isInteger(offerId) && offerId > 0 ? offerId : null,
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

    return NextResponse.json({ received: true });
  } catch (error) {
    if (error instanceof StripeConfigurationError) {
      return NextResponse.json({ error: "O processamento automático do pagamento está temporariamente indisponível.", code: error.code }, { status: error.status });
    }
    const message = error instanceof Stripe.errors.StripeSignatureVerificationError ? "A assinatura do webhook não foi validada." : "Webhook inválido.";
    const code = error instanceof Stripe.errors.StripeSignatureVerificationError ? "STRIPE_WEBHOOK_SIGNATURE_INVALID" : "STRIPE_WEBHOOK_PROCESSING_FAILED";
    console.error("[Stripe Webhook] verification or processing failed", { code, message });
    return NextResponse.json({ error: message, code }, { status: code === "STRIPE_WEBHOOK_SIGNATURE_INVALID" ? 400 : 502 });
  }
}

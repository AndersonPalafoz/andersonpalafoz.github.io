import { NextResponse } from "next/server";
import Stripe from "stripe";
import { fulfillCoursePurchase, fulfillMaterialPurchase } from "@/lib/db";
import { db } from "@/lib/db";
import { users, courses, courseOffers, materials } from "@/drizzle/schema";
import { and, eq } from "drizzle-orm";
import { isSuperAdminRole } from "@/lib/role-capabilities";
import { revokeStripePurchaseAccess } from "@/lib/stripe-refund";
import {
  getStripe,
  getExpectedStripeLivemode,
  getSessionCouponIds,
  countUserCouponRedemptions,
  MAX_COUPON_REDEMPTIONS_PER_USER,
  StripeConfigurationError,
} from "@/lib/stripe";

export const runtime = "nodejs";

const EXPECTED_CURRENCY = "brl";

function priceIdOf(price: string | Stripe.Price | null | undefined): string | null {
  if (!price) return null;
  return typeof price === "string" ? price : price.id;
}

/**
 * Confere via API do Stripe se algum cupom aplicado à sessão tem desconto
 * integral (percent_off == 100). Fonte de verdade é o cupom no Stripe, não
 * os metadados da sessão. Falha de consulta = sem desconto validado.
 */
async function hasValidatedFullDiscount(stripe: Stripe, session: Stripe.Checkout.Session): Promise<boolean> {
  for (const couponId of getSessionCouponIds(session)) {
    try {
      const coupon = await stripe.coupons.retrieve(couponId);
      if (coupon.percent_off === 100) return true;
    } catch (error) {
      console.error("[Stripe Webhook] não foi possível validar o cupom da sessão", {
        sessionId: session.id,
        couponId,
        error: error instanceof Error ? error.message : "erro desconhecido",
      });
      return false;
    }
  }
  return false;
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
      if (eventSession.payment_status !== "paid") {
        return NextResponse.json({ received: true });
      }

      // Recuperar a sessão e seus itens via API do Stripe (a sessão do evento
      // não traz os line items) e conferir a operação antes de conceder.
      const session = await stripe.checkout.sessions.retrieve(eventSession.id, {
        expand: ["discounts"],
      });
      if (session.payment_status !== "paid") {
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

      // Valor, moeda e itens: exatamente 1 item, quantidade 1, moeda BRL, e o
      // total da sessão precisa bater com a soma dos itens (já com desconto).
      // Cupom integral (100%): a sessão é marcada como paga com total zero.
      // Permitir total zero SOMENTE com desconto integral validado no Stripe;
      // sem ele, a exigência de total > 0 continua valendo. O preço/priceId
      // continua sendo conferido abaixo, como em qualquer sessão.
      const zeroTotalWithFullDiscount =
        session.amount_total === 0 &&
        (await hasValidatedFullDiscount(stripe, session));
      if (session.currency !== EXPECTED_CURRENCY || typeof session.amount_total !== "number" || (session.amount_total <= 0 && !zeroTotalWithFullDiscount)) {
        console.error("[Stripe Webhook] moeda ou total da sessão inesperado", { eventId: event.id, sessionId: session.id, currency: session.currency, amountTotal: session.amount_total });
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
      const lineItemsTotal = lineItems.data.reduce((sum, item) => sum + item.amount_total, 0);
      if (
        lineItem.quantity !== 1 ||
        lineItem.currency !== EXPECTED_CURRENCY ||
        lineItemsTotal !== session.amount_total
      ) {
        console.error("[Stripe Webhook] quantidade, moeda ou total dos itens divergente", { eventId: event.id, sessionId: session.id, quantity: lineItem.quantity, currency: lineItem.currency, lineItemsTotal, amountTotal: session.amount_total });
        return errorResponse(
          "STRIPE_AMOUNT_MISMATCH",
          "O pagamento foi recebido, mas o valor ou a moeda divergem do esperado.",
          422,
        );
      }

      // Limite por cliente no cupom (retaguarda para códigos digitados na
      // página do Stripe, que o checkout não vê antes da sessão). O limite
      // global é aplicado pelo próprio Stripe no resgate. Se o usuário já
      // resgatou este cupom antes, NÃO cumprir: o pagamento já foi capturado
      // e o caso precisa de revisão manual (reembolso ou concessão manual).
      const stripeCustomerId = typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;
      const couponIds = getSessionCouponIds(session);
      for (const stripeCouponId of couponIds) {
        const priorRedemptions = await countUserCouponRedemptions(stripe, {
          stripeCustomerId,
          userEmail: user.email,
          stripeCouponId,
          excludeSessionId: session.id,
        });
        if (priorRedemptions >= MAX_COUPON_REDEMPTIONS_PER_USER) {
          console.error("[Stripe Webhook] cupom já resgatado por este usuário; cumprimento recusado", { eventId: event.id, sessionId: session.id, userId, stripeCouponId, priorRedemptions });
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

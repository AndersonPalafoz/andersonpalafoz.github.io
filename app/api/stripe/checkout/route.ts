import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { and, eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { requireApprovedUser } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { courses, enrollments, materials, courseOffers } from "@/drizzle/schema";
import { effectiveAudience } from "@/lib/course-layers";
import {
  ensureCoursePrice,
  ensureMaterialPrice,
  getStripe,
  getStripeOrigin,
  materialPriceInCents,
  StripeConfigurationError,
} from "@/lib/stripe";
import { CLOSED_ENROLLMENT_MESSAGE, closedSelfEnrollmentContext } from "@/lib/course-contexts";
import { explicitContextId, loadContextAssignments } from "@/lib/course-context-server";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { isCourseFree } from "@/lib/course-pricing";
import {
  checkoutAcceptanceMetadata,
  priceChangedSinceConfirmation,
  PRICE_CHANGED_ERROR,
  validateAcceptanceDeclarations,
} from "@/lib/consent-guardrails";
import { encodeCartMetadata } from "@/lib/cart";
import { ensureStripeCustomer } from "@/lib/stripe-customer";
import {
  checkoutAttempt,
  checkoutIdempotencyKey,
  validateCartShape,
  type CheckoutIdempotencyItem,
} from "@/lib/stripe-checkout-guardrails";
import { readLimitedJsonObject } from "@/lib/api-body";

/**
 * Usuário com privilégio para turmas externas: mesma regra da matrícula
 * direta (`app/api/enrollments/route.ts`), unificada aqui. Turmas externas
 * (`sourceExternalClassId` não nulo) não aceitam autoinscrição nem compra
 * direta — o aluno precisa ser cadastrado por professor/administrador.
 * O privilégio vem do papel no banco/sessão, nunca do e-mail.
 */
function isPrivilegedForExternalClass(sessionRole: string | undefined | null, dbRole: string | undefined | null): boolean {
  return sessionRole === "admin" || sessionRole === "super_admin" || dbRole === "admin" || dbRole === "super_admin";
}

/**
 * Subtotal esperado da sessão, lido do preço do Stripe que será cobrado.
 * Vai nos metadados para o webhook recalcular subtotal/desconto/total e
 * recusar qualquer divergência — inclusive desconto de cupom estranho.
 */
async function expectedSubtotalCents(stripe: ReturnType<typeof getStripe>, priceId: string): Promise<number> {
  const price = await stripe.prices.retrieve(priceId);
  if (!price.active || price.currency !== "brl" || !Number.isInteger(price.unit_amount) || (price.unit_amount as number) < 50) {
    throw new Error("Preço do Stripe inválido para checkout em BRL.");
  }
  return price.unit_amount as number;
}

export async function POST(request: NextRequest) {
  try {
    const rawSession = await getServerSession(authOptions);
    if (!rawSession?.user?.email) return NextResponse.json({ error: "Faça login para realizar a compra." }, { status: 401 });
    // Checkout bloqueado para conta pendente/recusada/excluída: exige
    // aprovação relida do banco antes de criar qualquer sessão Stripe.
    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Acesso restrito a contas aprovadas." }, { status: 403 });
    const { session, user } = auth;
    if (!(await allowLimitedRequest("checkout-user", String(user.id), 15))) return NextResponse.json({ error: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." }, { status: 429 });
    const parsedBody = await readLimitedJsonObject(request, 32 * 1024);
    if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status, headers: { "Cache-Control": "no-store" } });
    const body = parsedBody.value;
    // P0 CDC/LGPD: nenhum checkout nasce sem aceite expresso dos
    // termos/privacidade e declaração de maioridade ou de responsável
    // legal pelo menor. O aceite é gravado nos metadados da sessão
    // Stripe (sem migração); ver lib/consent-guardrails.ts.
    const acceptanceError = validateAcceptanceDeclarations(body);
    if (acceptanceError) {
      return NextResponse.json(acceptanceError, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    const courseId = body.courseId ? Number(body.courseId) : null;
    const offerId = body.offerId ? Number(body.offerId) : null;
    const materialId = body.materialId ? Number(body.materialId) : null;

    if (Array.isArray(body.items)) {
      if (body.contractAccepted !== true) return NextResponse.json({ error: "Aceite o contrato para continuar." }, { status: 400 });
      // Mesma validação da compra individual, sem truncar: acima do
      // limite ou mesmo item duas vezes (mesmo com ofertas diferentes)
      // recusa em vez de cortar/duplicar cobrança em silêncio.
      const shape = validateCartShape(body.items);
      if (!shape.ok) return NextResponse.json({ error: shape.error }, { status: shape.status });
      const stripe = getStripe(); const origin = getStripeOrigin(request);
      const lineItems: {price:string;quantity:number}[] = [];
      const cartItems: {kind:"course"|"material";id:number;offerId?:number|null;priceCents:number}[] = [];
      const idempotencyItems: CheckoutIdempotencyItem[] = [];
      let subtotalCents = 0;
      for (const { kind, id, offerId: itemOfferId } of shape.items) {
        if (kind === "course") {
          const course = await db.query.courses.findFirst({ where: eq(courses.id, id) });
          if (!course || course.deletedAt || course.status != null && course.status !== "published") return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
          let offer: typeof courseOffers.$inferSelect | null = null;
          if (itemOfferId !== null) {
            offer = await db.query.courseOffers.findFirst({ where: and(eq(courseOffers.id, itemOfferId), eq(courseOffers.courseId, course.id)) }) ?? null;
            if (!offer || offer.deletedAt || offer.status !== "published") return NextResponse.json({ error: "Oferta não encontrada ou indisponível." }, { status: 404 });
            if (offer.sourceExternalClassId !== null && !isPrivilegedForExternalClass(session.user.role, user.role)) return NextResponse.json({ error: "Turmas externas não aceitam autoinscrição. O aluno precisa ser cadastrado por um professor ou administrador." }, { status: 403 });
          }
          if (!isPrivilegedForExternalClass(session.user.role, user.role)) {
            const assignments = await loadContextAssignments();
            const closed = closedSelfEnrollmentContext({ explicitContextId: offer ? explicitContextId(assignments, ["offer", offer.id], ["course", course.id]) : explicitContextId(assignments, ["course", course.id]), institution: offer?.institution, offerName: offer?.offerName, courseTitle: course.title, category: course.category, modality: offer?.modality ?? course.modality });
            if (closed || course.courseType === 4) return NextResponse.json({ error: CLOSED_ENROLLMENT_MESSAGE }, { status: 403 });
          }
          if (isCourseFree(course)) return NextResponse.json({ error: "Este curso é gratuito." }, { status: 400 });
          const existingEnrollment = await db.query.enrollments.findFirst({ where: and(eq(enrollments.userId, user.id), eq(enrollments.courseId, course.id)) });
          if (existingEnrollment && !offer) return NextResponse.json({ error: `Você já tem acesso a ${course.title}. Remova do carrinho.` }, { status: 409 });
          const priceId = await ensureCoursePrice(course);
          const unitAmountCents = await expectedSubtotalCents(stripe, priceId);
          subtotalCents += unitAmountCents;
          lineItems.push({ price: priceId, quantity: 1 });
          cartItems.push({ kind, id, offerId: itemOfferId, priceCents: unitAmountCents });
          idempotencyItems.push({ kind, id, offerId: itemOfferId, priceId, unitAmountCents });
        } else {
          const material = await db.query.materials.findFirst({ where: eq(materials.id, id) });
          if (!material || material.deletedAt) return NextResponse.json({ error: "Material não encontrado." }, { status: 404 });
          if (effectiveAudience(material) === "professor") return NextResponse.json({ error: "Este material não está à venda." }, { status: 422 });
          // Mesma recusa da compra individual: material sem arquivo não é
          // entregável pelo site, também não vende pelo carrinho.
          if (!material.fileUrl) return NextResponse.json({ error: "Este material ainda não está disponível para compra pelo site. Peça pelo WhatsApp." }, { status: 422 });
          const amountInCents = materialPriceInCents(material);
          if (!Number.isFinite(amountInCents) || amountInCents < 50) return NextResponse.json({ error: "Este material ainda não tem preço definido para venda avulsa." }, { status: 422 });
          const priceId = await ensureMaterialPrice(material);
          const unitAmountCents = await expectedSubtotalCents(stripe, priceId);
          subtotalCents += unitAmountCents;
          lineItems.push({ price: priceId, quantity: 1 });
          cartItems.push({ kind, id, priceCents: unitAmountCents });
          idempotencyItems.push({ kind, id, priceId, unitAmountCents });
        }
      }
      // Preço confirmado na tela do carrinho × preço que será cobrado,
      // igual à compra individual: divergência pede nova confirmação.
      if (priceChangedSinceConfirmation(body.expectedSubtotalCents ?? body.expectedPriceCents, subtotalCents)) {
        return NextResponse.json(PRICE_CHANGED_ERROR, { status: 409, headers: { "Cache-Control": "no-store" } });
      }
      const attempt = checkoutAttempt();
      const stripeCustomerId = await ensureStripeCustomer(stripe, user);
      const checkout = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          line_items: lineItems,
          customer: stripeCustomerId,
          client_reference_id: String(user.id),
          allow_promotion_codes: true,
          expires_at: attempt.expiresAtSeconds,
          metadata: { ...checkoutAcceptanceMetadata(attempt.windowStart), user_id: String(user.id), cart_items: encodeCartMetadata(cartItems), expected_subtotal_cents: String(subtotalCents), expected_currency: "brl", customer_email: user.email || "", stripe_customer_id: stripeCustomerId, contract_accepted_at: attempt.windowStart.toISOString(), contract_version: String(body.contractVersion || "2026-12-26").slice(0, 32) },
          success_url: `${origin}/pagamento/sucesso?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/carrinho?checkout=cancelled`,
        },
        { idempotencyKey: checkoutIdempotencyKey({ userId: user.id, items: idempotencyItems, subtotalCents, attempt }) },
      );
      return NextResponse.json({ checkoutUrl: checkout.url, sessionId: checkout.id });
    }

    if (!courseId && !materialId) return NextResponse.json({ error: "Item de compra inválido." }, { status: 400 });

    const stripe = getStripe();
    const origin = getStripeOrigin(request);

    // Cupons são privados: nenhum código é aceito nem divulgado por esta
    // API (sem oráculo de existência). O cliente digita o código somente na
    // página do Stripe (`allow_promotion_codes`); o webhook valida o cupom
    // local, o limite por usuário e os totais antes de liberar o acesso.
    if (courseId) {
      const course = await db.query.courses.findFirst({ where: eq(courses.id, courseId) });
      if (course?.deletedAt || (course && course.status != null && course.status !== "published")) return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
      if (!course) return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
      let offer: typeof courseOffers.$inferSelect | null = null;
      if (offerId !== null) {
        if (!Number.isInteger(offerId) || offerId <= 0) return NextResponse.json({ error: "Oferta inválida." }, { status: 400 });
        offer = await db.query.courseOffers.findFirst({ where: and(eq(courseOffers.id, offerId), eq(courseOffers.courseId, course.id)) }) ?? null;
        if (!offer || offer.deletedAt || offer.status !== "published") return NextResponse.json({ error: "Oferta não encontrada ou indisponível." }, { status: 404 });
        if (offer.sourceExternalClassId !== null && !isPrivilegedForExternalClass(session.user.role, user.role)) {
          return NextResponse.json({ error: "Turmas externas não aceitam autoinscrição. O aluno precisa ser cadastrado por um professor ou administrador." }, { status: 403 });
        }
      }
      // Contexto institucional (enrollmentOpen=false) não vende nem
      // autoinscreve, independente do formato 1–5.
      if (!isPrivilegedForExternalClass(session.user.role, user.role)) {
        const assignments = await loadContextAssignments();
        const closed = closedSelfEnrollmentContext({
          explicitContextId: offer
            ? explicitContextId(assignments, ["offer", offer.id], ["course", course.id])
            : explicitContextId(assignments, ["course", course.id]),
          institution: offer?.institution,
          offerName: offer?.offerName,
          courseTitle: course.title,
          category: course.category,
          modality: offer?.modality ?? course.modality,
        });
        if (closed || course.courseType === 4) {
          return NextResponse.json({ error: CLOSED_ENROLLMENT_MESSAGE }, { status: 403 });
        }
      }
      // Critério único (lib/course-pricing): isFree=true com preço > 0 vende normalmente.
      if (isCourseFree(course)) return NextResponse.json({ error: "Este curso é gratuito." }, { status: 400 });

      const existingEnrollment = await db.query.enrollments.findFirst({ where: and(eq(enrollments.userId, user.id), eq(enrollments.courseId, course.id)) });
      if (existingEnrollment && !offer) return NextResponse.json({ enrolled: true, courseId: course.id, message: "Você já tem acesso a este curso." }, { status: 409 });

      const priceId = await ensureCoursePrice(course);
      const subtotalCents = await expectedSubtotalCents(stripe, priceId);
      if (priceChangedSinceConfirmation(body.expectedPriceCents, subtotalCents)) {
        return NextResponse.json(PRICE_CHANGED_ERROR, { status: 409, headers: { "Cache-Control": "no-store" } });
      }
      const attempt = checkoutAttempt();
      const stripeCustomerId = await ensureStripeCustomer(stripe, user);
      const checkout = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          line_items: [{ price: priceId, quantity: 1 }],
          // Customer estável persistido (users.stripeCustomerId): sustenta
          // o limite de 1 resgate de cupom e as assinaturas; nunca um
          // Customer novo por compra.
          customer: stripeCustomerId,
          client_reference_id: String(user.id),
          allow_promotion_codes: true,
          expires_at: attempt.expiresAtSeconds,
          metadata: { ...checkoutAcceptanceMetadata(attempt.windowStart), user_id: String(user.id), course_id: String(course.id), ...(offer ? { offer_id: String(offer.id) } : {}), expected_subtotal_cents: String(subtotalCents), expected_currency: "brl", customer_email: user.email || "", stripe_customer_id: stripeCustomerId },
          success_url: `${origin}/pagamento/sucesso?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/cursos/${course.id}${offer ? `?offerId=${offer.id}&checkout=cancelled` : "?checkout=cancelled"}`,
        },
        { idempotencyKey: checkoutIdempotencyKey({ userId: user.id, items: [{ kind: "course", id: course.id, offerId: offer?.id ?? null, priceId, unitAmountCents: subtotalCents }], subtotalCents, attempt }) },
      );

      return NextResponse.json({ checkoutUrl: checkout.url, sessionId: checkout.id });
    }

    if (materialId) {
      const material = await db.query.materials.findFirst({ where: eq(materials.id, materialId) });
      if (!material || material.deletedAt) return NextResponse.json({ error: "Material não encontrado." }, { status: 404 });
      if (effectiveAudience(material) === "professor") {
        return NextResponse.json({ error: "Este material não está à venda." }, { status: 422 });
      }

      // Preço avulso por material (decisão do Anderson em 10/12/2026: cada
      // material tem o seu próprio preço, lido do registro). Sem preço
      // cadastrado o material não é vendido: recusar com clareza em vez de
      // cobrar um valor inventado. O preço do Stripe é criado/reutilizado a
      // partir do valor cadastrado (`ensureMaterialPrice`).
      // Material com preço mas sem arquivo não é entregável pelo site
      // (ex.: pagos da vitrine importados para o banco, cuja entrega é
      // pelo WhatsApp/e-mail): recusar a venda avulsa em vez de cobrar
      // sem entregar. Vincular o arquivo libera a venda.
      if (!material.fileUrl) {
        return NextResponse.json({ error: "Este material ainda não está disponível para compra pelo site. Peça pelo WhatsApp." }, { status: 422 });
      }
      const amountInCents = materialPriceInCents(material);
      if (!Number.isFinite(amountInCents) || amountInCents < 50) {
        return NextResponse.json({ error: "Este material ainda não tem preço definido para venda avulsa." }, { status: 422 });
      }
      const priceId = await ensureMaterialPrice(material);
      const subtotalCents = await expectedSubtotalCents(stripe, priceId);
      if (priceChangedSinceConfirmation(body.expectedPriceCents, subtotalCents)) {
        return NextResponse.json(PRICE_CHANGED_ERROR, { status: 409, headers: { "Cache-Control": "no-store" } });
      }

      const attempt = checkoutAttempt();
      const stripeCustomerId = await ensureStripeCustomer(stripe, user);
      const checkout = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          line_items: [{ price: priceId, quantity: 1 }],
          customer: stripeCustomerId,
          client_reference_id: String(user.id),
          allow_promotion_codes: true,
          expires_at: attempt.expiresAtSeconds,
          metadata: { ...checkoutAcceptanceMetadata(attempt.windowStart), user_id: String(user.id), material_id: String(material.id), expected_subtotal_cents: String(subtotalCents), expected_currency: "brl", customer_email: user.email || "", stripe_customer_id: stripeCustomerId },
          success_url: `${origin}/pagamento/sucesso?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/materiais/${material.id}?checkout=cancelled`,
        },
        { idempotencyKey: checkoutIdempotencyKey({ userId: user.id, items: [{ kind: "material", id: material.id, priceId, unitAmountCents: subtotalCents }], subtotalCents, attempt }) },
      );

      return NextResponse.json({ checkoutUrl: checkout.url, sessionId: checkout.id });
    }

    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  } catch (error) {
    if (error instanceof StripeConfigurationError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    }
    console.error("Stripe checkout error:", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json({ error: "Não foi possível iniciar o pagamento agora. Tente novamente em alguns instantes.", code: "STRIPE_CHECKOUT_FAILED" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}

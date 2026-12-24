import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { and, eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { requireApprovedUser } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { courses, enrollments, materials, courseOffers, coupons } from "@/drizzle/schema";
import { effectiveAudience } from "@/lib/course-layers";
import {
  ensureCoursePrice,
  ensureMaterialPrice,
  getStripe,
  getStripeOrigin,
  countUserCouponRedemptions,
  materialPriceInCents,
  MAX_COUPON_REDEMPTIONS_PER_USER,
  StripeConfigurationError,
} from "@/lib/stripe";
import { CLOSED_ENROLLMENT_MESSAGE, closedSelfEnrollmentContext } from "@/lib/course-contexts";
import { explicitContextId, loadContextAssignments } from "@/lib/course-context-server";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";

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

type CouponValidation =
  | { ok: true; discount: { coupon: string }; code: string }
  | { ok: false; status: number; error: string };

/**
 * Valida um cupom informado pelo cliente antes de criar a sessão do Stripe:
 * existe e está ativo no banco, não expirou, o cupom correspondente no Stripe
 * é válido e ainda tem resgates globais, e o usuário ainda não atingiu o
 * limite por cliente (1 resgate por usuário por cupom — política do servidor;
 * não há coluna de limite por usuário no schema, por isso o valor é fixo).
 *
 * O desconto validado é aplicado pelo servidor (`discounts: [{ coupon }]`);
 * o Stripe não permite `discounts` e `allow_promotion_codes` na mesma sessão.
 * Sem código informado, o cliente pode digitar um código promocional na
 * página do Stripe (`allow_promotion_codes`) — esse caminho é controlado no
 * webhook, que recusa o cumprimento quando o limite por cliente já estourou.
 */
async function validateCouponForCheckout(
  stripe: ReturnType<typeof getStripe>,
  user: { id: number; email: string | null },
  rawCode: unknown,
): Promise<CouponValidation> {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,64}$/.test(code)) {
    return { ok: false, status: 400, error: "Código de cupom inválido." };
  }

  const localCoupon = await db.query.coupons.findFirst({ where: eq(coupons.code, code) });
  if (!localCoupon) return { ok: false, status: 404, error: "Cupom não encontrado." };
  if (!localCoupon.active) return { ok: false, status: 422, error: "Este cupom está inativo." };
  if (localCoupon.redeemBy && localCoupon.redeemBy.getTime() <= Date.now()) {
    return { ok: false, status: 422, error: "Este cupom expirou." };
  }

  let stripeCoupon;
  try {
    stripeCoupon = await stripe.coupons.retrieve(localCoupon.stripeCouponId);
  } catch {
    console.error("[Stripe Checkout] cupom local sem correspondente no Stripe", { code, stripeCouponId: localCoupon.stripeCouponId });
    return { ok: false, status: 422, error: "Este cupom está indisponível no momento." };
  }
  if (!stripeCoupon.valid) return { ok: false, status: 422, error: "Este cupom não é mais válido." };
  if (
    localCoupon.maxRedemptions != null &&
    stripeCoupon.times_redeemed >= localCoupon.maxRedemptions
  ) {
    return { ok: false, status: 409, error: "O limite de resgates deste cupom foi atingido." };
  }

  const priorRedemptions = await countUserCouponRedemptions(stripe, {
    userEmail: user.email,
    stripeCouponId: stripeCoupon.id,
  });
  if (priorRedemptions >= MAX_COUPON_REDEMPTIONS_PER_USER) {
    return { ok: false, status: 409, error: "Este cupom já foi usado por você." };
  }

  return { ok: true, discount: { coupon: stripeCoupon.id }, code };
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
    const body = await request.json();
    if (body.couponCode !== undefined && body.couponCode !== null && String(body.couponCode).trim() !== "") {
      if (!(await allowLimitedRequest("coupon-user", String(user.id), 10))) return NextResponse.json({ error: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." }, { status: 429 });
    }
    const courseId = body.courseId ? Number(body.courseId) : null;
    const offerId = body.offerId ? Number(body.offerId) : null;
    const materialId = body.materialId ? Number(body.materialId) : null;

    if (!courseId && !materialId) return NextResponse.json({ error: "Item de compra inválido." }, { status: 400 });

    const stripe = getStripe();
    const origin = getStripeOrigin(request);

    // Cupom opcional informado pelo cliente: validado no servidor antes da
    // sessão. Sem ele, o campo de código promocional do Stripe continua
    // disponível na página de pagamento.
    let validatedCoupon: { discount: { coupon: string }; code: string } | null = null;
    if (body.couponCode !== undefined && body.couponCode !== null && String(body.couponCode).trim() !== "") {
      const validation = await validateCouponForCheckout(stripe, user, body.couponCode);
      if (!validation.ok) return NextResponse.json({ error: validation.error }, { status: validation.status });
      validatedCoupon = validation;
    }
    const discountParams = validatedCoupon
      ? { discounts: [validatedCoupon.discount], allow_promotion_codes: false }
      : { allow_promotion_codes: true };

    if (courseId) {
      const course = await db.query.courses.findFirst({ where: eq(courses.id, courseId) });
      if (course?.deletedAt) return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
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
      if (course.isFree) return NextResponse.json({ error: "Este curso é gratuito." }, { status: 400 });

      const existingEnrollment = await db.query.enrollments.findFirst({ where: and(eq(enrollments.userId, user.id), eq(enrollments.courseId, course.id)) });
      if (existingEnrollment && !offer) return NextResponse.json({ enrolled: true, courseId: course.id, message: "Você já tem acesso a este curso." }, { status: 409 });

      const priceId = await ensureCoursePrice(course);
      const checkout = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: [{ price: priceId, quantity: 1 }],
        customer_email: user.email || undefined,
        client_reference_id: String(user.id),
        ...discountParams,
        metadata: { user_id: String(user.id), course_id: String(course.id), ...(offer ? { offer_id: String(offer.id) } : {}), customer_email: user.email || "", customer_name: user.name || "" },
        success_url: `${origin}/pagamento/sucesso?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/cursos/${course.id}${offer ? `?offerId=${offer.id}&checkout=cancelled` : "?checkout=cancelled"}`,
      });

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
      const amountInCents = materialPriceInCents(material);
      if (!Number.isFinite(amountInCents) || amountInCents < 50) {
        return NextResponse.json({ error: "Este material ainda não tem preço definido para venda avulsa." }, { status: 422 });
      }
      const priceId = await ensureMaterialPrice(material);

      const checkout = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: [{ price: priceId, quantity: 1 }],
        customer_email: user.email || undefined,
        client_reference_id: String(user.id),
        ...discountParams,
        metadata: { user_id: String(user.id), material_id: String(material.id), customer_email: user.email || "", customer_name: user.name || "" },
        success_url: `${origin}/pagamento/sucesso?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/materiais/${material.id}?checkout=cancelled`,
      });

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

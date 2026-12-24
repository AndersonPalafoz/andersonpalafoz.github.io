import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike } from "drizzle-orm";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { coupons } from "@/drizzle/schema";
import { getStripe } from "@/lib/stripe";
import { requireSuperAdminUser } from "@/lib/superadmin-user";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSuperAdminUser();
    if (!user) return NextResponse.json({ error: "Acesso restrito ao superadministrador." }, { status: 403 });
    const params = request.nextUrl.searchParams;
    const search = params.get("search")?.trim().slice(0, 64) || "";
    const status = params.get("status") || "all";
    const pageSizeValue = Number(params.get("pageSize") || 20);
    const pageValue = Number(params.get("page") || 1);
    const pageSize = Number.isInteger(pageSizeValue) ? Math.min(Math.max(pageSizeValue, 1), 50) : 20;
    const page = Number.isInteger(pageValue) ? Math.max(pageValue, 1) : 1;
    if (!["all", "active", "inactive"].includes(status)) return NextResponse.json({ error: "Status de cupom inválido." }, { status: 400 });
    const filters = [
      ...(search ? [ilike(coupons.code, `%${search}%`)] : []),
      ...(status === "all" ? [] : [eq(coupons.active, status === "active")]),
    ];
    // limit+1: hasMore só é verdade quando existe de fato um próximo registro
    // (com exatamente pageSize cupons, "Próxima" não leva a uma página vazia).
    const rows = await db.select().from(coupons).where(filters.length ? and(...filters) : undefined).orderBy(desc(coupons.createdAt)).limit(pageSize + 1).offset((page - 1) * pageSize);
    const items = rows.slice(0, pageSize);
    return NextResponse.json({ coupons: items, pagination: { page, pageSize, hasMore: rows.length > pageSize }, filters: { search, status } });
  } catch (error) {
    console.error("Erro ao carregar cupons:", error);
    return NextResponse.json({ error: "Não foi possível carregar os cupons." }, { status: 500 });
  }
}

/**
 * Interpreta a validade enviada pelo painel. A UI envia ISO com fuso
 * (`new Date(datetime-local).toISOString()`, no fuso do navegador). Um valor
 * "nu" de datetime-local (sem fuso) é interpretado em America/Bahia
 * (UTC-3 fixo, sem horário de verão desde 2019), nunca no fuso do servidor.
 */
export function parseRedeemBy(value: unknown): Date | null {
  if (value == null || value === "") return null;
  const text = String(value).trim();
  const naive = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(text);
  const date = new Date(naive ? `${text.length === 16 ? `${text}:00` : text}-03:00` : text);
  return Number.isFinite(date.getTime()) ? date : new Date(Number.NaN);
}

function promotionCouponId(promotionCode: Stripe.PromotionCode): string | null {
  const coupon = promotionCode.promotion?.coupon;
  if (!coupon) return null;
  return typeof coupon === "string" ? coupon : coupon.id;
}

/** O cupom já existente no Stripe é o mesmo desconto que foi pedido? */
function couponMatchesRequest(
  stripeCoupon: Stripe.Coupon,
  input: { percentOff: number | null; amountOff: number | null; maxRedemptions: number | null },
): boolean {
  if ((stripeCoupon as { deleted?: boolean }).deleted) return false;
  if (stripeCoupon.valid === false) return false;
  if (input.percentOff != null) {
    if (stripeCoupon.percent_off == null || Math.abs(stripeCoupon.percent_off - input.percentOff) > 0.001) return false;
  } else if (stripeCoupon.amount_off !== input.amountOff || stripeCoupon.currency !== "brl") {
    return false;
  }
  if (input.maxRedemptions != null && stripeCoupon.max_redemptions !== input.maxRedemptions) return false;
  return true;
}

export async function POST(request: NextRequest) {
  // Estado para compensação em falha parcial (F1): nada pode ficar ativo no
  // Stripe e invisível no admin. Se algo falhar depois de criar no Stripe,
  // desfazemos (desativar promotion code + deletar coupon); se a compensação
  // também falhar, repetir a criação com o mesmo código adota o órfão
  // (reconciliação abaixo) em vez de colidir com erro cru do Stripe.
  let stripe: Stripe | null = null;
  let createdCouponId: string | null = null;
  let createdPromotionCodeId: string | null = null;
  const compensate = async () => {
    if (!stripe) return true;
    let ok = true;
    if (createdPromotionCodeId) {
      try { await stripe.promotionCodes.update(createdPromotionCodeId, { active: false }); } catch { ok = false; }
    }
    if (createdCouponId) {
      try { await stripe.coupons.del(createdCouponId); } catch { ok = false; }
    }
    return ok;
  };

  try {
    const user = await requireSuperAdminUser();
    if (!user) return NextResponse.json({ error: "Acesso restrito ao superadministrador." }, { status: 403 });

    const body = await request.json();
    const code = String(body.code || "").trim().toUpperCase();
    const percentOff = body.percentOff === "" || body.percentOff == null ? null : Number(body.percentOff);
    // amountOff continua em centavos na API (inteiro); a UI pede em reais e converte.
    const amountOff = body.amountOff === "" || body.amountOff == null ? null : Number(body.amountOff);
    const maxRedemptions = body.maxRedemptions === "" || body.maxRedemptions == null ? null : Number(body.maxRedemptions);
    const redeemBy = parseRedeemBy(body.redeemBy);

    if (!/^[A-Z0-9_-]{3,64}$/.test(code)) return NextResponse.json({ error: "Use um código com 3 a 64 caracteres alfanuméricos, hífen ou sublinhado." }, { status: 400 });
    if ((percentOff == null) === (amountOff == null)) return NextResponse.json({ error: "Informe percentual ou valor fixo, mas não os dois." }, { status: 400 });
    if (percentOff != null && (!Number.isFinite(percentOff) || percentOff <= 0 || percentOff > 100)) return NextResponse.json({ error: "O percentual deve estar entre 0,01 e 100." }, { status: 400 });
    if (amountOff != null && (!Number.isInteger(amountOff) || amountOff < 50)) return NextResponse.json({ error: "O valor fixo deve ser de pelo menos R$ 0,50." }, { status: 400 });
    if (maxRedemptions != null && (!Number.isInteger(maxRedemptions) || maxRedemptions < 1)) return NextResponse.json({ error: "O limite de resgates deve ser um inteiro positivo." }, { status: 400 });
    if (redeemBy && (!Number.isFinite(redeemBy.getTime()) || redeemBy.getTime() <= Date.now())) return NextResponse.json({ error: "A data de expiração deve estar no futuro." }, { status: 400 });

    const existing = await db.query.coupons.findFirst({ where: eq(coupons.code, code) });
    if (existing) return NextResponse.json({ error: "Já existe um cupom com esse código." }, { status: 409 });

    stripe = getStripe();

    // Reconciliação (F1): um cupom com este id já pode existir no Stripe por
    // uma criação anterior que falhou depois de criá-lo. Adotar somente se
    // for exatamente o desconto pedido; se for outro desconto, recusar sem
    // tocar nele e sem vazar erro cru do Stripe.
    let stripeCoupon: Stripe.Coupon | null = null;
    try {
      stripeCoupon = await stripe.coupons.retrieve(code);
    } catch {
      stripeCoupon = null; // não existe (ou ilegível): tenta criar abaixo
    }
    if (stripeCoupon) {
      if (!couponMatchesRequest(stripeCoupon, { percentOff, amountOff, maxRedemptions })) {
        return NextResponse.json(
          { error: "Já existe no Stripe um cupom com esse código, mas com desconto diferente do informado. Confira no painel do Stripe antes de reutilizar o código." },
          { status: 409 },
        );
      }
    } else {
      try {
        stripeCoupon = await stripe.coupons.create({
          id: code,
          duration: "once",
          percent_off: percentOff ?? undefined,
          amount_off: amountOff ?? undefined,
          currency: amountOff != null ? "brl" : undefined,
          max_redemptions: maxRedemptions ?? undefined,
          redeem_by: redeemBy ? Math.floor(redeemBy.getTime() / 1000) : undefined,
          metadata: { created_by: String(user.id), code },
        });
        createdCouponId = stripeCoupon.id;
      } catch (createError) {
        // Corrida/órfão que o retrieve não viu: se agora existe um cupom
        // idêntico, adota para reconciliar; senão, erro genérico abaixo.
        const raced = await stripe.coupons.retrieve(code).catch(() => null);
        if (!raced || !couponMatchesRequest(raced, { percentOff, amountOff, maxRedemptions })) throw createError;
        stripeCoupon = raced;
      }
    }

    // O cliente digita códigos promocionais no Checkout (`allow_promotion_codes`),
    // e o Stripe só aceita códigos de Promotion Code — um Coupon sozinho é
    // backend-driven e não é digitável. "Sincronizado" só vale com promotion
    // code ATIVO e do MESMO cupom (F2): um código digitável de outro desconto
    // nunca é adotado, e falha aqui não vira sucesso silencioso.
    let stripePromotionCodeId: string | null = null;
    const existingPromotionCodes = await stripe.promotionCodes.list({ code, limit: 100 }).catch(() => null);
    const sameCouponPromotion = existingPromotionCodes?.data.find(
      (promotionCode) => promotionCode.active && promotionCouponId(promotionCode) === stripeCoupon.id,
    );
    if (sameCouponPromotion) {
      stripePromotionCodeId = sameCouponPromotion.id;
    } else if (existingPromotionCodes && existingPromotionCodes.data.some((promotionCode) => promotionCode.active)) {
      // O código digitável já pertence a outro desconto: criar o nosso é
      // impossível e adotar o alheio aplicaria valor diverso. Desfaz o que
      // foi criado agora e recusa de forma explícita.
      const compensated = await compensate();
      return NextResponse.json(
        {
          error: compensated
            ? "Esse código digitável já existe no Stripe vinculado a outro desconto, então o cupom não foi criado. Use outro código ou ajuste o existente no painel do Stripe."
            : "Esse código digitável já existe no Stripe vinculado a outro desconto e não foi possível desfazer a criação parcial. Confira o cupom no painel do Stripe.",
        },
        { status: 409 },
      );
    } else {
      try {
        const stripePromotionCode = await stripe.promotionCodes.create({
          code,
          promotion: { type: "coupon", coupon: stripeCoupon.id },
          active: true,
          max_redemptions: maxRedemptions ?? undefined,
          expires_at: redeemBy ? Math.floor(redeemBy.getTime() / 1000) : undefined,
        });
        stripePromotionCodeId = stripePromotionCode.id;
        createdPromotionCodeId = stripePromotionCode.id;
      } catch (promotionCodeError) {
        console.error("Falha ao criar o código promocional digitável do cupom:", {
          stripeCouponId: stripeCoupon.id,
          error: promotionCodeError instanceof Error ? promotionCodeError.message : "unknown_error",
        });
        const compensated = await compensate();
        return NextResponse.json(
          {
            error: compensated
              ? "O cupom não foi criado: o Stripe não aceitou o código digitável, e a criação parcial foi desfeita. Tente novamente."
              : "O Stripe não aceitou o código digitável e não foi possível desfazer a criação parcial. Repita a criação com o mesmo código para reconciliar, ou confira no painel do Stripe.",
          },
          { status: 502 },
        );
      }
    }

    // Limite por cliente: 1 resgate por usuário por cupom (política do servidor,
    // `MAX_COUPON_REDEMPTIONS_PER_USER` em lib/stripe.ts). Não há coluna para
    // esse limite no schema, por isso ele é fixo e validado no checkout (código
    // informado) e no webhook (código digitado no Stripe). O limite global
    // (`maxRedemptions`) continua sendo o do Stripe.
    let created;
    try {
      [created] = await db.insert(coupons).values({
        code,
        stripeCouponId: stripeCoupon.id,
        percentOff: percentOff == null ? null : String(percentOff),
        amountOff: amountOff == null ? null : String(amountOff),
        currency: "brl",
        maxRedemptions,
        redeemBy,
        active: true,
        createdBy: user.id,
      }).returning();
    } catch (insertError) {
      // Falha ao gravar local depois do Stripe: compensar para não deixar
      // desconto ativo e invisível no admin (F1).
      console.error("Falha ao gravar o cupom local após criar no Stripe:", insertError);
      const compensated = await compensate();
      return NextResponse.json(
        {
          error: compensated
            ? "O cupom não foi criado: falhou ao gravar no site e a criação no Stripe foi desfeita. Tente novamente."
            : "Falhou ao gravar o cupom no site e não foi possível desfazer a criação no Stripe. Repita a criação com o mesmo código para reconciliar o registro.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { coupon: created, stripePromotionCodeId, synchronized: stripePromotionCodeId !== null },
      { status: 201 },
    );
  } catch (error) {
    console.error("Erro ao criar cupom:", error);
    const compensated = await compensate();
    return NextResponse.json(
      {
        error: compensated
          ? "Não foi possível criar o cupom. Nada ficou ativo no Stripe; tente novamente."
          : "Não foi possível criar o cupom e a criação parcial no Stripe não pôde ser desfeita. Repita a criação com o mesmo código para reconciliar.",
      },
      { status: 500 },
    );
  }
}

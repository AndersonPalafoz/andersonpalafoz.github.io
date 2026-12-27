import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike } from "drizzle-orm";
import { db } from "@/lib/db";
import { coupons } from "@/drizzle/schema";
import { getStripe } from "@/lib/stripe";
import { requireSuperAdminUser } from "@/lib/superadmin-user";
import { ADMIN_AUDIT_ACTIONS, logAdminActivity } from "@/lib/admin-audit";
import { readLimitedJsonObject } from "@/lib/api-body";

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

export async function POST(request: NextRequest) {
  try {
    const user = await requireSuperAdminUser();
    if (!user) return NextResponse.json({ error: "Acesso restrito ao superadministrador." }, { status: 403 });

    const parsedBody = await readLimitedJsonObject(request, 8192);
    if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    const body = parsedBody.value;
    const code = String(body.code || "").trim().toUpperCase();
    const percentOff = body.percentOff === "" || body.percentOff == null ? null : Number(body.percentOff);
    const amountOff = body.amountOff === "" || body.amountOff == null ? null : Number(body.amountOff);
    const maxRedemptions = body.maxRedemptions === "" || body.maxRedemptions == null ? null : Number(body.maxRedemptions);
    // amountOff continua em centavos na API (inteiro); a UI pede em reais e converte.
    const redeemBy = parseRedeemBy(body.redeemBy);

    // Promotion Code do Stripe aceita letras, dígitos e hífen (sem
    // sublinhado); validar aqui evita criar cupom que nunca seria digitável.
    if (!/^[A-Z0-9-]{3,64}$/.test(code)) return NextResponse.json({ error: "Use um código com 3 a 64 caracteres alfanuméricos ou hífen." }, { status: 400 });
    if ((percentOff == null) === (amountOff == null)) return NextResponse.json({ error: "Informe percentual ou valor fixo, mas não os dois." }, { status: 400 });
    if (percentOff != null && (!Number.isFinite(percentOff) || percentOff <= 0 || percentOff > 100)) return NextResponse.json({ error: "O percentual deve estar entre 0,01 e 100." }, { status: 400 });
    if (amountOff != null && (!Number.isInteger(amountOff) || amountOff < 50)) return NextResponse.json({ error: "O valor fixo deve ser de pelo menos R$ 0,50." }, { status: 400 });
    if (maxRedemptions != null && (!Number.isInteger(maxRedemptions) || maxRedemptions < 1)) return NextResponse.json({ error: "O limite de resgates deve ser um inteiro positivo." }, { status: 400 });
    if (redeemBy && (!Number.isFinite(redeemBy.getTime()) || redeemBy.getTime() <= Date.now())) return NextResponse.json({ error: "A data de expiração deve estar no futuro." }, { status: 400 });

    const existing = await db.query.coupons.findFirst({ where: eq(coupons.code, code) });
    if (existing) return NextResponse.json({ error: "Já existe um cupom com esse código." }, { status: 409 });

    // Criação atômica nos três registros (Coupon, Promotion Code e banco):
    // o código é privado e só existe como Promotion Code digitável na
    // página do Stripe. O Coupon NÃO usa o código como ID nem em metadados
    // (o ID do cupom aparece em sessões/recibos e vazaria o código), nenhum
    // registro preexistente no Stripe é adotado, e qualquer falha desfaz o
    // que já foi criado em vez de responder sucesso parcial.
    const stripe = getStripe();
    let stripeCouponId: string | null = null;
    let stripePromotionCodeId: string | null = null;
    try {
      const stripeCoupon = await stripe.coupons.create({
        duration: "once",
        percent_off: percentOff ?? undefined,
        amount_off: amountOff ?? undefined,
        currency: amountOff != null ? "brl" : undefined,
        max_redemptions: maxRedemptions ?? undefined,
        redeem_by: redeemBy ? Math.floor(redeemBy.getTime() / 1000) : undefined,
        metadata: { created_by: String(user.id) },
      });
      stripeCouponId = stripeCoupon.id;

      // O cliente digita códigos promocionais no Checkout
      // (`allow_promotion_codes`), e o Stripe só aceita códigos de
      // Promotion Code — um Coupon sozinho não é digitável. Limite global
      // e expiração são replicados aqui para valerem no resgate digitado.
      // Limite por cliente (1 resgate por usuário por cupom, política do
      // servidor em lib/stripe.ts) é validado no webhook, pois o código só
      // é conhecido na página do Stripe.
      const stripePromotionCode = await stripe.promotionCodes.create({
        code,
        promotion: { type: "coupon", coupon: stripeCoupon.id },
        active: true,
        max_redemptions: maxRedemptions ?? undefined,
        expires_at: redeemBy ? Math.floor(redeemBy.getTime() / 1000) : undefined,
      });
      stripePromotionCodeId = stripePromotionCode.id;

      const [created] = await db.insert(coupons).values({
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

      await logAdminActivity({
        adminEmail: user.email ?? "",
        action: ADMIN_AUDIT_ACTIONS.CREATE,
        targetName: "Cupom Stripe",
        details: `Cupom criado e sincronizado (${percentOff != null ? `${percentOff}%` : "valor fixo"}${maxRedemptions ? `, limite ${maxRedemptions}` : ""}).`,
      });
      return NextResponse.json({ coupon: created, stripePromotionCodeId, synchronized: stripePromotionCodeId !== null }, { status: 201 });
    } catch (creationError) {
      // Rollback do que já foi criado no Stripe, sem adotar registro alheio
      // nem registrar o código privado em log.
      if (stripePromotionCodeId) {
        await stripe.promotionCodes.update(stripePromotionCodeId, { active: false }).catch(() => null);
      }
      if (stripeCouponId) {
        await stripe.coupons.del(stripeCouponId).catch(() => null);
      }
      console.error("Erro ao criar cupom; registros parciais desfeitos.", {
        stripeCouponId,
        stripePromotionCodeId,
        error: creationError instanceof Error ? creationError.message : "unknown_error",
      });
      return NextResponse.json(
        { error: "Não foi possível criar o cupom. Nenhum registro parcial foi mantido; confira se o código já não existe no Stripe e tente novamente." },
        { status: 502 },
      );
    }
  } catch (error) {
    console.error("Erro ao criar cupom:", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json({ error: "Não foi possível criar o cupom." }, { status: 500 });
  }
}

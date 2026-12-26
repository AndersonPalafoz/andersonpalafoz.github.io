import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { courses, materials, type Course, type Material } from "@/drizzle/schema";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { isSettledPaymentStatus, resolveSessionDiscounts } from "@/lib/stripe-coupons";

export { getSessionCouponIds } from "@/lib/stripe-coupons";

let stripeClient: Stripe | null = null;

export type StripeConfigurationErrorCode = "STRIPE_NOT_CONFIGURED" | "STRIPE_INVALID_KEY";

export class StripeConfigurationError extends Error {
  readonly code: StripeConfigurationErrorCode;
  readonly status = 503;

  constructor(code: StripeConfigurationErrorCode, message: string) {
    super(message);
    this.name = "StripeConfigurationError";
    this.code = code;
  }
}

function readStripeSecretKey() {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new StripeConfigurationError(
      "STRIPE_NOT_CONFIGURED",
      "O pagamento online está temporariamente indisponível. O administrador precisa configurar o Stripe no ambiente de produção.",
    );
  }
  if (!/^sk_(test|live)_[A-Za-z0-9]+$/.test(secretKey)) {
    throw new StripeConfigurationError(
      "STRIPE_INVALID_KEY",
      "O pagamento online está temporariamente indisponível. A configuração do Stripe precisa ser revisada pelo administrador.",
    );
  }
  return secretKey;
}

export function getStripe() {
  if (!stripeClient) {
    try {
      stripeClient = new Stripe(readStripeSecretKey());
    } catch (error) {
      if (error instanceof StripeConfigurationError) throw error;
      throw new StripeConfigurationError(
        "STRIPE_INVALID_KEY",
        "O pagamento online está temporariamente indisponível. A configuração do Stripe precisa ser revisada pelo administrador.",
      );
    }
  }
  return stripeClient;
}

/** Limite de resgates de um mesmo cupom por usuário (política do servidor). */
export const MAX_COUPON_REDEMPTIONS_PER_USER = 1;

/**
 * Origem de retorno do Stripe, sempre a partir da configuração do servidor.
 * O cabeçalho `Origin` da requisição NUNCA é usado: um atacante poderia
 * apontar o retorno/pagamento para um domínio próprio. A ordem segue o
 * padrão já usado no projeto (`NEXT_PUBLIC_SITE_URL` em
 * lib/learning-storage.ts; `NEXTAUTH_URL` como URL canônica em
 * VERCEL_ENV_SETUP.md e no layout).
 *
 * O parâmetro `request` é mantido por compatibilidade com os chamadores e é
 * ignorado de propósito.
 */
export function getStripeOrigin(_request?: Request) {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXTAUTH_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
  ];
  for (const candidate of candidates) {
    const origin = toSafeHttpOrigin(candidate);
    if (origin) return origin;
  }
  return "http://localhost:3000";
}

function toSafeHttpOrigin(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^/]+$/i.test(trimmed)) return null;
  return trimmed;
}

/**
 * Ambiente esperado dos eventos do Stripe, derivado da chave secreta
 * configurada (`sk_live_*` -> live, `sk_test_*` -> test). O webhook rejeita
 * eventos cujo `livemode` não bata com a chave, para que um endpoint de
 * teste nunca cumpra uma compra de produção e vice-versa.
 */
export function getExpectedStripeLivemode(): boolean | null {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim() || "";
  if (secretKey.startsWith("sk_live_")) return true;
  if (secretKey.startsWith("sk_test_")) return false;
  return null;
}

/**
 * Conta quantas sessões de checkout liquidadas já resgataram um cupom,
 * para o limite de 1 por usuário. Retaguarda histórica: a trava principal
 * agora é local (`coupon_redemptions`, índice único cupom+usuário,
 * gravada no webhook antes do fulfillment); esta contagem cobre resgates
 * anteriores à tabela local, incluindo Customers guest antigos criados
 * com o mesmo e-mail antes do Customer estável persistido
 * (`users.stripeCustomerId`). Por isso conta o Customer estável E os
 * Customers do e-mail, paginando as sessões (sem o teto antigo de 100).
 */
export async function countUserCouponRedemptions(
  stripe: Stripe,
  input: {
    stripeCustomerId?: string | null;
    userEmail?: string | null;
    stripeCouponId: string;
    excludeSessionId?: string;
  },
): Promise<number> {
  const customerIds = new Set<string>();
  if (input.stripeCustomerId) customerIds.add(input.stripeCustomerId);
  if (input.userEmail) {
    const customers = await stripe.customers.list({ email: input.userEmail, limit: 100 });
    for (const customer of customers.data) customerIds.add(customer.id);
  }
  if (customerIds.size === 0) return 0;

  let count = 0;
  for (const customerId of customerIds) {
    let startingAfter: string | undefined;
    // Teto de segurança de paginação (50 páginas × 100): histórico maior
    // que isso é caso de revisão manual, não de varredura infinita.
    for (let page = 0; page < 50; page += 1) {
      const sessions = await stripe.checkout.sessions.list({
        customer: customerId,
        limit: 100,
        expand: ["data.discounts"],
        ...(startingAfter ? { starting_after: startingAfter } : {}),
      });
      for (const session of sessions.data) {
        if (session.id === input.excludeSessionId) continue;
        if (!isSettledPaymentStatus(session.payment_status, session.amount_total)) continue;
        if (!(session.discounts?.length)) continue;
        const discounts = await resolveSessionDiscounts(stripe, session);
        if (discounts.some((discount) => discount.couponId === input.stripeCouponId)) count += 1;
      }
      if (!sessions.has_more || sessions.data.length === 0) break;
      startingAfter = sessions.data[sessions.data.length - 1].id;
    }
  }
  return count;
}

export function stripeBrandImageUrls() {
  const origin = getStripeOrigin();
  // Stripe só aceita URL pública; em localhost a imagem é omitida.
  if (!origin.startsWith("https://")) return [];
  return [`${origin}${BRAND_ASSETS.horizontal}`];
}

async function refreshStripeProductBrand(stripe: Stripe, productId?: string | null) {
  if (!productId) return;
  const images = stripeBrandImageUrls();
  if (!images.length) return;
  try {
    // Capa posta de propósito no produto (ex.: material pago) não é
    // sobrescrita pela logo a cada checkout: só grava marca se vazio.
    const product = await stripe.products.retrieve(productId);
    if (product.images?.length) return;
    await stripe.products.update(productId, { images });
  } catch (error) {
    // Marca no checkout nunca pode impedir a compra.
    console.error("Stripe product brand update error:", error instanceof Error ? error.message : "unknown_error");
  }
}

/**
 * O Price armazenado ainda corresponde ao preço atual cadastrado? Preço
 * alterado no admin invalida `stripePriceId`, mas esta conferência é a
 * retaguarda para qualquer outro caminho de edição: reutilizar um Price com
 * valor divergente cobraria o preço antigo exibindo o novo.
 */
async function storedPriceMatches(stripe: Stripe, priceId: string, amountInCents: number): Promise<boolean> {
  try {
    const price = await stripe.prices.retrieve(priceId);
    return price.active && price.currency === "brl" && price.unit_amount === amountInCents;
  } catch {
    return false;
  }
}

async function archiveStripePrice(stripe: Stripe, priceId: string | null | undefined) {
  if (!priceId) return;
  try {
    await stripe.prices.update(priceId, { active: false });
  } catch (error) {
    console.error("Stripe price archive error:", error instanceof Error ? error.message : "unknown_error");
  }
}

export async function ensureCoursePrice(course: Course) {
  const stripe = getStripe();
  const amountInCents = Math.round(Number(course.price || 0) * 100);
  if (!Number.isFinite(amountInCents) || amountInCents < 50) throw new Error("O preço do curso deve ser de pelo menos R$ 0,50.");
  if (course.stripePriceId && (await storedPriceMatches(stripe, course.stripePriceId, amountInCents))) {
    await refreshStripeProductBrand(stripe, course.stripeProductId);
    return course.stripePriceId;
  }

  const productId = course.stripeProductId ?? (await stripe.products.create({
    name: course.title,
    description: course.description || `Curso de inglês ${course.level}`,
    images: stripeBrandImageUrls(),
    metadata: { course_id: String(course.id), level: course.level },
  })).id;
  const price = await stripe.prices.create({
    product: productId,
    currency: "brl",
    unit_amount: amountInCents,
  });
  await db.update(courses).set({ stripeProductId: productId, stripePriceId: price.id, updatedAt: new Date() }).where(eq(courses.id, course.id));
  await archiveStripePrice(stripe, course.stripePriceId);
  return price.id;
}

/**
 * Preço avulso do material em centavos, a partir do valor cadastrado no
 * registro do material (`materials.price`). Retorna 0 (ou NaN, se o valor
 * cadastrado for inválido) quando o material não tem preço definido — nesse
 * caso o material NÃO é vendido avulso. Decisão do Anderson em 10/12/2026:
 * cada material tem o seu próprio preço; nenhum valor fixo único.
 */
export function materialPriceInCents(material: Pick<Material, "price">): number {
  return Math.round(Number(material.price || 0) * 100);
}

/**
 * Preço do Stripe para a compra avulsa de um material, seguindo o mesmo
 * padrão de `ensureCoursePrice`: reutiliza o `stripePriceId` armazenado no
 * material; sem ele, cria produto + preço no Stripe a partir do preço
 * cadastrado (`materials.price`) e grava os IDs no registro. Lança erro
 * quando o material não tem preço válido — o checkout transforma isso numa
 * recusa clara (422), nunca num preço inventado.
 */
export async function ensureMaterialPrice(material: Material) {
  const stripe = getStripe();
  const amountInCents = materialPriceInCents(material);
  if (!Number.isFinite(amountInCents) || amountInCents < 50) throw new Error("O material ainda não tem preço definido para venda avulsa.");
  if (material.stripePriceId && (await storedPriceMatches(stripe, material.stripePriceId, amountInCents))) {
    await refreshStripeProductBrand(stripe, material.stripeProductId);
    return material.stripePriceId;
  }

  const productId = material.stripeProductId ?? (await stripe.products.create({
    name: `Material: ${material.title}`,
    description: material.description || `Material de inglês ${material.level}`,
    images: stripeBrandImageUrls(),
    metadata: { material_id: String(material.id), level: material.level },
  })).id;
  const price = await stripe.prices.create({
    product: productId,
    currency: "brl",
    unit_amount: amountInCents,
  });
  await db.update(materials).set({ stripeProductId: productId, stripePriceId: price.id, updatedAt: new Date() }).where(eq(materials.id, material.id));
  await archiveStripePrice(stripe, material.stripePriceId);
  return price.id;
}

export function isStripeConfigured() {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim() || "";
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || "";
  return /^sk_(test|live)_[A-Za-z0-9]+$/.test(secretKey) && webhookSecret.length > 0;
}

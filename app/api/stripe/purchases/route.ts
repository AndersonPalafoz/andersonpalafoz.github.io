import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { requireApprovedUser } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { coursePurchases, courses, enrollments } from "@/drizzle/schema";
import { getStripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

const noStoreHeaders = { "Cache-Control": "no-store" };

type VerifiedPayment = {
  amountTotal: number | null;
  currency: string | null;
  paymentStatus: string | null;
  receiptUrl: string | null;
};

async function verifyStripePayment(
  checkoutSessionId: string | null,
  userId: number,
): Promise<{ payment: VerifiedPayment | null; paymentError: string | null }> {
  if (!checkoutSessionId || checkoutSessionId.startsWith("mock_")) {
    return {
      payment: null,
      paymentError: "Pagamento não verificado: esta compra não possui uma sessão Stripe verificável.",
    };
  }

  try {
    const checkout = await getStripe().checkout.sessions.retrieve(checkoutSessionId, {
      expand: ["payment_intent.latest_charge"],
    });
    if (checkout.metadata?.user_id !== String(userId)) {
      return { payment: null, paymentError: "Pagamento não verificado para esta conta." };
    }
    if (checkout.payment_status !== "paid") {
      return {
        payment: {
          amountTotal: null,
          currency: null,
          paymentStatus: checkout.payment_status ?? null,
          receiptUrl: null,
        },
        paymentError: "O Stripe ainda não confirmou este pagamento.",
      };
    }
    const paymentIntent =
      typeof checkout.payment_intent === "object" && checkout.payment_intent
        ? checkout.payment_intent
        : null;
    const charge =
      paymentIntent &&
      typeof paymentIntent.latest_charge === "object" &&
      paymentIntent.latest_charge
        ? paymentIntent.latest_charge
        : null;
    return {
      payment: {
        amountTotal: checkout.amount_total ?? null,
        currency: checkout.currency ?? null,
        paymentStatus: checkout.payment_status,
        receiptUrl: charge?.receipt_url || null,
      },
      paymentError: null,
    };
  } catch {
    return {
      payment: null,
      paymentError: "Pagamento não verificado: não foi possível confirmar esta compra no Stripe.",
    };
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { purchases: [], error: "Não autenticado." },
        { status: 401, headers: noStoreHeaders },
      );
    }

    // Dados privados de compra: só conta aprovada e não excluída.
    const auth = await requireApprovedUser();
    if (!auth) {
      return NextResponse.json(
        { purchases: [], error: "Acesso restrito a contas aprovadas." },
        { status: 403, headers: noStoreHeaders },
      );
    }
    const { user } = auth;

    const rawPurchases = await db
      .select({
        purchaseId: coursePurchases.id,
        checkoutSessionId: coursePurchases.stripeCheckoutSessionId,
        createdAt: coursePurchases.createdAt,
        courseId: courses.id,
        courseTitle: courses.title,
        courseLevel: courses.level,
      })
      .from(coursePurchases)
      .innerJoin(courses, eq(coursePurchases.courseId, courses.id))
      .where(eq(coursePurchases.userId, user.id));

    const items = await Promise.all(
      rawPurchases.map(async (purchase) => {
        const [enrollment, verified] = await Promise.all([
          db.query.enrollments.findFirst({
            where: (enrollmentRow, { and, eq: eqOp }) =>
              and(eqOp(enrollmentRow.userId, user.id), eqOp(enrollmentRow.courseId, purchase.courseId)),
          }),
          verifyStripePayment(purchase.checkoutSessionId, user.id),
        ]);

        return {
          id: purchase.purchaseId,
          checkoutSessionId:
            purchase.checkoutSessionId && !purchase.checkoutSessionId.startsWith("mock_")
              ? purchase.checkoutSessionId
              : null,
          purchasedAt: purchase.createdAt
            ? new Date(purchase.createdAt).toISOString()
            : null,
          course: {
            id: purchase.courseId,
            title: purchase.courseTitle,
            level: purchase.courseLevel,
          },
          payment: verified.payment,
          paymentError: verified.paymentError,
          progress: enrollment?.progress ?? 0,
        };
      }),
    );

    return NextResponse.json({ purchases: items }, { headers: noStoreHeaders });
  } catch (error) {
    console.error("Purchases history error:", error);
    return NextResponse.json(
      {
        purchases: [],
        error: "Não foi possível carregar o histórico de compras no momento.",
      },
      { status: 200, headers: noStoreHeaders },
    );
  }
}

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { requireApprovedUser } from "@/lib/admin-auth";
import { getStripe } from "@/lib/stripe";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    // Dado privado de compra: só conta aprovada e não excluída.
    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Acesso restrito a contas aprovadas." }, { status: 403 });
    const { user } = auth;
    if (!user.stripeCustomerId) return NextResponse.json({ subscriptions: [] });
    const subscriptions = await getStripe().subscriptions.list({ customer: user.stripeCustomerId, status: "all", limit: 20 });
    return NextResponse.json({ subscriptions: subscriptions.data.map((subscription) => ({ id: subscription.id, status: subscription.status, cancelAtPeriodEnd: subscription.cancel_at_period_end, currentPeriodEnd: subscription.items.data[0]?.current_period_end ? new Date(subscription.items.data[0].current_period_end * 1000).toISOString() : null, price: subscription.items.data[0]?.price?.unit_amount ?? null, currency: subscription.items.data[0]?.price?.currency ?? null })) });
  } catch (error) { console.error("Subscriptions history error:", error); return NextResponse.json({ error: "Não foi possível carregar assinaturas." }, { status: 500 }); }
}

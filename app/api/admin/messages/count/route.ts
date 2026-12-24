import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { contactMessages } from "@/drizzle/schema";
import { eq, count } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireAdmin();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const unreadResult = await db.select({ count: count() }).from(contactMessages).where(eq(contactMessages.isRead, false));
    const totalResult = await db.select({ count: count() }).from(contactMessages);

    return NextResponse.json({
      unread: unreadResult[0]?.count || 0,
      total: totalResult[0]?.count || 0,
    });
  } catch (error) {
    console.error("Error fetching message count:", error);
    // Erro não é zero: contador zerado fingiria caixa de entrada vazia.
    return NextResponse.json({ error: "Não foi possível contar as mensagens." }, { status: 500 });
  }
}

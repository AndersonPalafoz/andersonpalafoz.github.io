import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { adminActivityLogs } from "@/drizzle/schema";
import { desc, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const limit = Math.min(Math.max(Number.parseInt(searchParams.get("limit") || "15", 10) || 15, 1), 50);
    const offset = Math.max(Number.parseInt(searchParams.get("offset") || "0", 10) || 0, 0);
    const [logs, countRows] = await Promise.all([
      db.select().from(adminActivityLogs).orderBy(desc(adminActivityLogs.createdAt)).limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(adminActivityLogs),
    ]);
    const total = Number(countRows[0]?.count || 0);
    return NextResponse.json({ logs, pagination: { limit, offset, total, totalPages: Math.max(1, Math.ceil(total / limit)), hasMore: offset + logs.length < total } });
  } catch (error) {
    console.error("Erro ao carregar logs administrativos:", error);
    return NextResponse.json({ error: "Não foi possível carregar os logs administrativos." }, { status: 500 });
  }
}

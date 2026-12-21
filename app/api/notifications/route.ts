import { NextResponse } from "next/server";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db, getUserByEmail } from "@/lib/db";
import { notifications } from "@/drizzle/schema";

async function currentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;
  return getUserByEmail(session.user.email);
}

async function unreadCount(userId: number) {
  const [row] = await db
    .select({ value: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return row?.value ?? 0;
}

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const countOnly = new URL(request.url).searchParams.get("count") === "1";
  if (countOnly) {
    return NextResponse.json(
      { unreadCount: await unreadCount(user.id) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const [items, totalUnread] = await Promise.all([
    db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(50),
    unreadCount(user.id),
  ]);
  return NextResponse.json(
    { notifications: items, unreadCount: totalUnread },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function PATCH(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const notificationId = Number(body.id);
  const where = body.all === true
    ? and(eq(notifications.userId, user.id), isNull(notifications.readAt))
    : and(eq(notifications.userId, user.id), eq(notifications.id, notificationId));
  if (body.all !== true && !Number.isInteger(notificationId)) return NextResponse.json({ error: "Notificação inválida" }, { status: 400 });
  await db.update(notifications).set({ readAt: new Date() }).where(where);
  return NextResponse.json({ success: true });
}

export async function DELETE() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  await db.delete(notifications).where(eq(notifications.userId, user.id));
  return NextResponse.json({ success: true });
}

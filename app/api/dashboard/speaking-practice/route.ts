import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { and, eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";
import { activities, enrollments } from "@/drizzle/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const user = auth.user;

  const rows = await db.select({ id: activities.id, courseId: activities.courseId, title: activities.title, description: activities.description })
    .from(activities)
    .innerJoin(enrollments, eq(enrollments.courseId, activities.courseId))
    .where(and(eq(enrollments.userId, user.id), eq(activities.type, "speaking")))
    .limit(50);

  return NextResponse.json({ activities: rows }, { headers: { "Cache-Control": "no-store" } });
}

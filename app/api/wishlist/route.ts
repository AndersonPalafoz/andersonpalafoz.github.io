import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { courses, wishlistItems } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";

function currentUserId(session: { user?: { id?: string | null } } | null) {
  const value = Number(session?.user?.id);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export async function GET() {
  if (!currentUserId(await getServerSession(authOptions))) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  const userId = auth.user.id;
  const items = await db.query.wishlistItems.findMany({ where: eq(wishlistItems.userId, userId), with: { course: true } });
  return NextResponse.json({ items: items.filter((item) => item.course && !item.course.deletedAt && (item.course.status == null || item.course.status === "published")) });
}

export async function POST(request: Request) {
  if (!currentUserId(await getServerSession(authOptions))) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  const userId = auth.user.id;
  const body = await request.json();
  const courseId = Number(body.courseId);
  if (!Number.isInteger(courseId) || courseId <= 0) return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
  const course = await db.query.courses.findFirst({ where: and(eq(courses.id, courseId), isNull(courses.deletedAt), eq(courses.status, "published")) });
  if (!course) return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
  const existing = await db.query.wishlistItems.findFirst({ where: and(eq(wishlistItems.userId, userId), eq(wishlistItems.courseId, courseId)) });
  if (existing) return NextResponse.json({ item: existing });
  const [item] = await db.insert(wishlistItems).values({ userId, courseId }).returning();
  return NextResponse.json({ item }, { status: 201 });
}

export async function DELETE(request: Request) {
  if (!currentUserId(await getServerSession(authOptions))) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  const userId = auth.user.id;
  const { searchParams } = new URL(request.url);
  const courseId = Number(searchParams.get("courseId"));
  if (!Number.isInteger(courseId) || courseId <= 0) return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
  await db.delete(wishlistItems).where(and(eq(wishlistItems.userId, userId), eq(wishlistItems.courseId, courseId)));
  return NextResponse.json({ removed: true });
}

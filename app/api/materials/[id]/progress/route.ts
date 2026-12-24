import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";
import { materialProgress, materials } from "@/drizzle/schema";
import { hasMaterialAccess } from "@/lib/material-access";

async function currentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return { user: null, pending: false };
  const auth = await requireApprovedUser();
  return { user: auth?.user ?? null, pending: !auth };
}

function materialIdFrom(params: { id: string }) {
  const value = Number(params.id);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const materialId = materialIdFrom(await context.params);
  const { user, pending } = await currentUser();
  if (!materialId) return NextResponse.json({ error: "Material inválido." }, { status: 400 });
  if (pending) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  if (!user) return NextResponse.json({ completed: false, authenticated: false });
  const progress = await db.query.materialProgress.findFirst({ where: and(eq(materialProgress.userId, user.id), eq(materialProgress.materialId, materialId)) });
  return NextResponse.json({ completed: Boolean(progress?.completed), progress: progress || null, authenticated: true });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const materialId = materialIdFrom(await context.params);
  const { user, pending } = await currentUser();
  if (pending) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  if (!materialId || !user) return NextResponse.json({ error: "Autenticação e material válidos são necessários." }, { status: 401 });
  const material = await db.query.materials.findFirst({ where: eq(materials.id, materialId) });
  if (!material) return NextResponse.json({ error: "Material não encontrado." }, { status: 404 });
  if (!(await hasMaterialAccess(user, material))) {
    return NextResponse.json({ error: "Você não tem acesso a este material." }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const completed = body.completed !== false;
  const record = (await db.insert(materialProgress).values({ userId: user.id, materialId, completed, completedAt: completed ? new Date() : null, updatedAt: new Date() }).onConflictDoUpdate({ target: [materialProgress.userId, materialProgress.materialId], set: { completed, completedAt: completed ? new Date() : null, updatedAt: new Date() } }).returning())[0];
  return NextResponse.json({ success: true, progress: record, completed });
}

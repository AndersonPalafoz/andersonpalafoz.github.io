import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";
import { materialProgress } from "@/drizzle/schema";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ authenticated: false, completedMaterialIds: [] });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  const user = auth.user;
  const rows = await db.select({ materialId: materialProgress.materialId }).from(materialProgress).where(eq(materialProgress.userId, user.id));
  return NextResponse.json({ authenticated: true, completedMaterialIds: rows.map((row) => row.materialId) });
}

import { isTeacherOrAdminRole } from "@/lib/role-capabilities";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { teacherZipExports, users } from "@/drizzle/schema";
import { eq, and, isNull, desc } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const role = session?.user?.role;
    if (!session?.user || !isTeacherOrAdminRole(role)) {
      return NextResponse.json({ error: "Acesso restrito a professores e administradores." }, { status: 403 });
    }

    const dbUser = await db.query.users.findFirst({
      where: and(eq(users.email, session.user.email ?? ""), isNull(users.deletedAt)),
    });
    if (!dbUser) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }

    const exportsList = await db
      .select({
        id: teacherZipExports.id,
        filename: teacherZipExports.filename,
        materialCount: teacherZipExports.materialCount,
        totalBytes: teacherZipExports.totalBytes,
        createdAt: teacherZipExports.createdAt,
      })
      .from(teacherZipExports)
      .where(eq(teacherZipExports.userId, dbUser.id))
      .orderBy(desc(teacherZipExports.createdAt))
      .limit(50);

    return NextResponse.json({ exports: exportsList }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error fetching teacher ZIP export history:", error);
    return NextResponse.json({ error: "Não foi possível carregar o histórico de exportações." }, { status: 500 });
  }
}

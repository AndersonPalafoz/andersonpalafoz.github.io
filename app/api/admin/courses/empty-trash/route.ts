import { SUPER_ADMIN_EMAIL, isSuperadmin, type StoredRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db, getTrashCourses, deleteCourse } from "@/lib/db";
import { adminActivityLogs } from "@/drizzle/schema";

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Esvaziar a lixeira é exclusão definitiva em massa: só superadmin.
    if (!isSuperadmin({ email: admin.user.email, role: admin.user.role as StoredRole })) {
      return NextResponse.json({ error: "Esvaziar a lixeira é exclusivo do superadministrador." }, { status: 403 });
    }

    const trashCourses = await getTrashCourses(null);
    if (!trashCourses || trashCourses.length === 0) {
      return NextResponse.json({ success: true, count: 0, message: "A lixeira já está vazia." });
    }

    const ids = trashCourses.map((c) => c.id);
    for (const id of ids) {
      await deleteCourse(id);
    }

    try {
      await db.insert(adminActivityLogs).values({
        userId: admin.user.id || null,
        userEmail: admin.user.email || SUPER_ADMIN_EMAIL,
        userName: admin.user.name || "Administrador",
        action: "empty_trash",
        targetType: "course",
        targetIds: ids.join(","),
        details: `Lixeira esvaziada completamente: ${ids.length} curso(s) excluído(s) permanentemente.`,
      });
    } catch (logErr) {
      console.error("Erro ao registrar log de auditoria ao esvaziar lixeira:", logErr);
    }

    return NextResponse.json({ success: true, count: ids.length });
  } catch (error) {
    console.error("Erro ao esvaziar lixeira:", error);
    return NextResponse.json({ error: "Falha ao esvaziar lixeira." }, { status: 500 });
  }
}

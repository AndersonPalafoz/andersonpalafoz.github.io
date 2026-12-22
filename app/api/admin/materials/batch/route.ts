import { SUPER_ADMIN_EMAIL, isAdminRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { requireTeacherOrAdmin, canManageMaterial } from "@/lib/admin-auth";
import { db, restoreMaterial, softDeleteMaterial, deleteMaterial } from "@/lib/db";
import { adminActivityLogs } from "@/drizzle/schema";

export async function POST(request: NextRequest) {
  try {
    const admin = await requireTeacherOrAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { action, ids } = body as { action: "restore" | "permanent_delete" | "soft_delete"; ids: number[] };

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "Nenhum ID de material fornecido." }, { status: 400 });
    }

    const validActions = ["restore", "permanent_delete", "soft_delete"];
    if (!validActions.includes(action) || ids.some((id) => !Number.isInteger(id) || id <= 0)) {
      return NextResponse.json({ error: "Ação ou IDs de material inválidos." }, { status: 400 });
    }
    const isGlobalAdmin =
      admin.user.email?.toLowerCase() === SUPER_ADMIN_EMAIL || isAdminRole(admin.user.role);
    if (action === "permanent_delete" && !isGlobalAdmin) {
      return NextResponse.json(
        { error: "Exclusão definitiva de material é apenas da administração." },
        { status: 403 }
      );
    }
    // Sem operação parcial fora de escopo: professor só age nos próprios.
    for (const id of ids) {
      if (!(await canManageMaterial(admin, id, { includeDeleted: action !== "soft_delete" }))) {
        return NextResponse.json(
          { error: "Forbidden: professores só podem gerenciar seus próprios materiais." },
          { status: 403 }
        );
      }
    }

    const results = [];
    for (const id of ids) {
      if (action === "restore") {
        results.push(await restoreMaterial(id));
      } else if (action === "permanent_delete") {
        results.push(await deleteMaterial(id));
      } else if (action === "soft_delete") {
        results.push(await softDeleteMaterial(id));
      }
    }

    try {
      const actionLabel = action === "restore" ? "batch_restore_material" : action === "permanent_delete" ? "batch_permanent_delete_material" : "batch_soft_delete_material";
      await db.insert(adminActivityLogs).values({
        userId: admin.user.id || null,
        userEmail: admin.user.email || SUPER_ADMIN_EMAIL,
        userName: admin.user.name || "Administrador",
        action: actionLabel,
        targetType: "material",
        targetIds: ids.join(","),
        details: `Executada operação em lote (${action}) em ${ids.length} material(is).`,
      });
    } catch (logErr) {
      console.error("Erro ao registrar log de auditoria de materiais:", logErr);
    }

    return NextResponse.json({ success: true, count: results.length });
  } catch (error) {
    console.error("Erro em operação em lote de materiais:", error);
    return NextResponse.json({ error: "Falha ao processar operação em lote de materiais." }, { status: 500 });
  }
}

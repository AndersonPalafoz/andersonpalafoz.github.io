import { SUPER_ADMIN_EMAIL, isSuperadmin, type StoredRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { requireTeacherOrAdmin, canManageMaterial } from "@/lib/admin-auth";
import { db, restoreMaterial, softDeleteMaterial, deleteMaterial } from "@/lib/db";
import { adminActivityLogs, materials } from "@/drizzle/schema";
import { inArray } from "drizzle-orm";
import { describeMaterialDeletionImpact, getMaterialDeletionImpact } from "@/lib/material-deletion-impact";

const MAX_BATCH_MATERIALS = 100;

export async function POST(request: NextRequest) {
  try {
    const admin = await requireTeacherOrAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const action = body?.action;
    const rawIds = body?.ids;

    if (!Array.isArray(rawIds) || rawIds.length === 0 || rawIds.length > 1000) {
      return NextResponse.json({ error: "Nenhum ID de material fornecido." }, { status: 400 });
    }

    const validActions = ["restore", "permanent_delete", "soft_delete"];
    if (!validActions.includes(action) || rawIds.some((id: unknown) => typeof id !== "number" || !Number.isInteger(id) || id <= 0)) {
      return NextResponse.json({ error: "Ação ou IDs de material inválidos." }, { status: 400 });
    }
    const ids = [...new Set(rawIds as number[])];
    if (ids.length > MAX_BATCH_MATERIALS) {
      return NextResponse.json({ error: `Selecione no máximo ${MAX_BATCH_MATERIALS} materiais por lote.` }, { status: 400 });
    }
    if (action === "permanent_delete" && !isSuperadmin({ email: admin.user.email, role: admin.user.role as StoredRole })) {
      return NextResponse.json(
        { error: "Exclusão definitiva de material é exclusiva do superadministrador." },
        { status: 403 }
      );
    }
    // Pré-valida existência (e lixeira, no definitivo) antes de executar.
    const targets = await db.query.materials.findMany({ where: inArray(materials.id, ids), columns: { id: true, deletedAt: true } });
    if (targets.length !== ids.length) {
      return NextResponse.json({ error: "Material não encontrado." }, { status: 404 });
    }
    if (action === "permanent_delete" && targets.some((material) => !material.deletedAt)) {
      return NextResponse.json({ error: "Exclua o material logicamente primeiro (ele precisa estar na lixeira) antes de excluir definitivamente." }, { status: 400 });
    }
    if (action === "restore" && targets.some((material) => !material.deletedAt)) {
      return NextResponse.json({ error: "Só materiais que estão na lixeira podem ser restaurados." }, { status: 409 });
    }
    if (action === "soft_delete" && targets.some((material) => material.deletedAt)) {
      return NextResponse.json({ error: "Um ou mais materiais selecionados já estão na lixeira." }, { status: 409 });
    }
    // Lote não contorna a guarda individual: cortesia bloqueia o
    // definitivo e exige confirmação reforçada para ir à lixeira.
    if (action !== "restore") {
      const blocked: string[] = [];
      for (const id of ids) {
        const impact = await getMaterialDeletionImpact(id);
        if (impact.blockingTotal > 0) blocked.push(`material ${id}: ${describeMaterialDeletionImpact(impact)}`);
      }
      if (blocked.length > 0 && (action === "permanent_delete" || body?.confirmImpact !== true)) {
        return NextResponse.json(
          {
            error: action === "permanent_delete"
              ? `Exclusão definitiva bloqueada (${blocked.join("; ")}). Mantenha na lixeira ou revogue as cortesias antes.`
              : `Confirme o impacto antes de mover para a lixeira (${blocked.join("; ")}). Quem recebeu cortesia perde o acesso enquanto estiver na lixeira.`,
            code: action === "permanent_delete" ? "MATERIAL_DELETE_BLOCKED_BY_GRANTS" : "MATERIAL_TRASH_CONFIRM_IMPACT",
          },
          { status: 409 },
        );
      }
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

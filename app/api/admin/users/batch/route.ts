import { SUPER_ADMIN_EMAIL, isAdminRole, isSuperAdminRole, isSuperadmin, type StoredRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db, restoreUser, softDeleteUser } from "@/lib/db";
import { deleteUserWithStorage } from "@/lib/lgpd-server";
import { adminActivityLogs, users } from "@/drizzle/schema";
import { inArray } from "drizzle-orm";
import { readLimitedJsonObject } from "@/lib/api-body";

const NO_STORE = { "Cache-Control": "private, no-store" };

const VALID_ACTIONS = ["restore", "permanent_delete", "soft_delete"] as const;
type BatchAction = (typeof VALID_ACTIONS)[number];

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403, headers: NO_STORE });
    }
    const hasGlobalGovernance = isSuperadmin({ email: admin.user.email, role: admin.user.role as StoredRole });

    const parsed = await readLimitedJsonObject(request, 16384);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
    }
    const body = parsed.value;
    const action = body.action as BatchAction;
    const rawIds = body.ids;

    if (!VALID_ACTIONS.includes(action)) {
      return NextResponse.json({ error: "Ação inválida." }, { status: 400, headers: NO_STORE });
    }
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      return NextResponse.json({ error: "Nenhum ID de usuário fornecido." }, { status: 400, headers: NO_STORE });
    }
    if (!rawIds.every((id) => typeof id === "number" && Number.isInteger(id) && id > 0)) {
      return NextResponse.json({ error: "IDs de usuário inválidos." }, { status: 400, headers: NO_STORE });
    }
    const ids = [...new Set(rawIds as number[])];
    if (ids.length > 100) {
      return NextResponse.json({ error: "Selecione no máximo 100 usuários por lote." }, { status: 400, headers: NO_STORE });
    }
    if (action === "permanent_delete" && ids.length > 25) {
      return NextResponse.json({ error: "A exclusão definitiva aceita no máximo 25 usuários por lote." }, { status: 400, headers: NO_STORE });
    }

    // Mesma proteção da rota individual (app/api/admin/users/route.ts):
    // valida TODOS os alvos antes de executar qualquer um. Se qualquer
    // alvo violar uma regra, o lote inteiro é recusado sem executar nada.
    const targets = await db.query.users.findMany({ where: inArray(users.id, ids) });
    if (targets.length !== ids.length) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404, headers: NO_STORE });
    }

    for (const targetUser of targets) {
      const isProtectedAccount =
        targetUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL || isSuperAdminRole(targetUser.role);

      if (action === "restore") {
        if (!hasGlobalGovernance && (isProtectedAccount || isAdminRole(targetUser.role))) {
          return NextResponse.json({ error: "Administradores só podem gerenciar alunos e professores." }, { status: 403, headers: NO_STORE });
        }
        if (isProtectedAccount) {
          return NextResponse.json({ error: "A conta principal não precisa de recuperação." }, { status: 400, headers: NO_STORE });
        }
        continue;
      }

      // soft_delete e permanent_delete
      if (isProtectedAccount) {
        return NextResponse.json({ error: "A conta principal não pode ser excluída." }, { status: 403, headers: NO_STORE });
      }
      if (!hasGlobalGovernance && isAdminRole(targetUser.role)) {
        return NextResponse.json({ error: "Administradores não podem excluir outras contas administrativas." }, { status: 403, headers: NO_STORE });
      }
      if (action === "permanent_delete") {
        if (!hasGlobalGovernance) {
          return NextResponse.json({ error: "A exclusão definitiva é exclusiva do superadministrador." }, { status: 403, headers: NO_STORE });
        }
        if (!targetUser.deletedAt) {
          return NextResponse.json(
            { error: "Exclua o usuário logicamente primeiro (ele precisa estar na lixeira) antes de excluir definitivamente." },
            { status: 400, headers: NO_STORE },
          );
        }
      }
    }

    const results = [];
    for (const id of ids) {
      if (action === "restore") {
        results.push(await restoreUser(id));
      } else if (action === "permanent_delete") {
        const deletion = await deleteUserWithStorage(id);
        results.push({
          deleted: deletion.deleted,
          tombstone: deletion.tombstone,
          retained: deletion.retained,
          storage: deletion.storage,
        });
      } else if (action === "soft_delete") {
        results.push(await softDeleteUser(id));
      }
    }

    try {
      const actionLabel = action === "restore" ? "batch_restore_user" : action === "permanent_delete" ? "batch_permanent_delete_user" : "batch_soft_delete_user";
      await db.insert(adminActivityLogs).values({
        userId: admin.user.id || null,
        userEmail: admin.user.email || SUPER_ADMIN_EMAIL,
        userName: admin.user.name || "Administrador",
        action: actionLabel,
        targetType: "user",
        targetIds: ids.join(","),
        details: `Executada operação em lote (${action}) em ${ids.length} usuário(s).`,
      });
    } catch (logErr) {
      console.error("Erro ao registrar log de auditoria de usuários:", logErr);
    }

    return NextResponse.json({ success: true, count: results.length }, { headers: NO_STORE });
  } catch (error) {
    console.error("Erro em operação em lote de usuários:", error);
    return NextResponse.json({ error: "Falha ao processar operação em lote de usuários." }, { status: 500, headers: NO_STORE });
  }
}

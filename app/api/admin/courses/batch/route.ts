import { SUPER_ADMIN_EMAIL, isSuperadmin, type StoredRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, canManageCourse } from "@/lib/admin-auth";
import { db, restoreCourse, softDeleteCourse, deleteCourse } from "@/lib/db";
import { adminActivityLogs, courses } from "@/drizzle/schema";
import { inArray } from "drizzle-orm";
import { describeCourseDeletionImpact, getCourseDeletionImpact } from "@/lib/course-deletion-impact";

const VALID_ACTIONS = ["restore", "permanent_delete", "soft_delete"] as const;
const MAX_BATCH_COURSES = 100;

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const action = body?.action;
    const rawIds = body?.ids;

    // Ação fora do enum nunca executa nada (antes caía no log como
    // soft_delete sem apagar, e ids inválidos iam direto ao banco).
    if (!VALID_ACTIONS.includes(action)) {
      return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
    }
    if (!Array.isArray(rawIds) || rawIds.length === 0 || rawIds.length > 1000) {
      return NextResponse.json({ error: "Nenhum ID de curso fornecido." }, { status: 400 });
    }
    if (!rawIds.every((id) => typeof id === "number" && Number.isInteger(id) && id > 0)) {
      return NextResponse.json({ error: "IDs de curso inválidos." }, { status: 400 });
    }
    const ids = [...new Set(rawIds as number[])];
    if (ids.length > MAX_BATCH_COURSES) {
      return NextResponse.json({ error: `Selecione no máximo ${MAX_BATCH_COURSES} cursos por lote.` }, { status: 400 });
    }
    if (action === "permanent_delete" && !isSuperadmin({ email: admin.user.email, role: admin.user.role as StoredRole })) {
      return NextResponse.json({ error: "A exclusão definitiva de cursos é exclusiva do superadministrador." }, { status: 403 });
    }

    // Pré-valida todos os alvos antes de executar qualquer um: lote
    // recusado não deixa operação parcial.
    const targets = await db.query.courses.findMany({ where: inArray(courses.id, ids), columns: { id: true, deletedAt: true } });
    if (targets.length !== ids.length) {
      return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
    }
    if (action === "permanent_delete" && targets.some((course) => !course.deletedAt)) {
      return NextResponse.json({ error: "Exclua o curso logicamente primeiro (ele precisa estar na lixeira) antes de excluir definitivamente." }, { status: 400 });
    }
    if (action === "restore" && targets.some((course) => !course.deletedAt)) {
      return NextResponse.json({ error: "Só cursos que estão na lixeira podem ser restaurados." }, { status: 409 });
    }
    if (action === "soft_delete" && targets.some((course) => course.deletedAt)) {
      return NextResponse.json({ error: "Um ou mais cursos selecionados já estão na lixeira." }, { status: 409 });
    }
    // Lote não contorna a guarda da exclusão individual: definitiva com
    // matrícula/compra/cortesia/certificado é recusada inteira, e mandar
    // para a lixeira em lote exige a mesma confirmação reforçada.
    if (action !== "restore") {
      const blocked: string[] = [];
      for (const id of ids) {
        const impact = await getCourseDeletionImpact(id);
        if (impact.total > 0) blocked.push(`curso ${id}: ${describeCourseDeletionImpact(impact)}`);
      }
      if (blocked.length > 0 && (action === "permanent_delete" || body?.confirmImpact !== true)) {
        return NextResponse.json(
          {
            error: action === "permanent_delete"
              ? `Exclusão definitiva bloqueada (${blocked.join("; ")}). Mantenha na lixeira ou resolva os vínculos antes.`
              : `Confirme o impacto antes de mover para a lixeira (${blocked.join("; ")}). Quem está matriculado perde o acesso enquanto estiver na lixeira.`,
            code: action === "permanent_delete" ? "COURSE_DELETE_BLOCKED_BY_ENROLLMENTS" : "COURSE_TRASH_CONFIRM_IMPACT",
          },
          { status: 409 },
        );
      }
    }
    for (const id of ids) {
      if (!(await canManageCourse(admin, id, { includeDeleted: action !== "soft_delete" }))) {
        return NextResponse.json({ error: `Forbidden: professor não possui permissão para gerenciar o curso ID ${id}.` }, { status: 403 });
      }
    }

    const results = [];
    for (const id of ids) {
      if (action === "restore") {
        results.push(await restoreCourse(id));
      } else if (action === "permanent_delete") {
        results.push(await deleteCourse(id));
      } else if (action === "soft_delete") {
        results.push(await softDeleteCourse(id));
      }
    }

    // Registrar no log de atividades administrativas
    try {
      const actionLabel = action === "restore" ? "batch_restore" : action === "permanent_delete" ? "batch_permanent_delete" : "batch_soft_delete";
      await db.insert(adminActivityLogs).values({
        userId: admin.user.id || null,
        userEmail: admin.user.email || SUPER_ADMIN_EMAIL,
        userName: admin.user.name || "Administrador",
        action: actionLabel,
        targetType: "course",
        targetIds: ids.join(","),
        details: `Executada operação em lote (${action}) em ${ids.length} curso(s).`,
      });
    } catch (logErr) {
      console.error("Erro ao registrar log de auditoria em lote:", logErr);
    }

    return NextResponse.json({ success: true, count: results.length });
  } catch (error) {
    console.error("Erro em operação em lote de cursos:", error);
    return NextResponse.json({ error: "Falha ao processar operação em lote." }, { status: 500 });
  }
}

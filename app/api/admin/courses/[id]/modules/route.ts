import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { canManageCourse, requireSuperAdmin, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { courses, lessons, modules } from "@/drizzle/schema";
import { auditTrash, describeLessonModuleImpact, getLessonModuleImpact, isLessonTrashContainer, permanentlyDeleteLessons, syncCourseModuleCount, trashCourseId } from "@/lib/lesson-module-trash";
import { isCompleteOrder } from "@/lib/academic-hierarchy";

type RouteContext = { params: Promise<{ id: string }> };

async function getCourseId(context: RouteContext) {
  const { id } = await context.params;
  const courseId = Number(id);
  return Number.isInteger(courseId) && courseId > 0 ? courseId : null;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const courseId = await getCourseId(context);
    if (!courseId) return NextResponse.json({ error: "ID do curso inválido" }, { status: 400 });
    if (!(await canManageCourse(session, courseId))) return NextResponse.json({ error: "Acesso restrito a este curso." }, { status: 403 });

    // Projeção mínima: devolver o curso cru vazava googleDriveLinks e os
    // IDs do Stripe para qualquer professor vinculado (a listagem de
    // cursos já removia esses campos; aqui não). A tela de módulos só usa
    // a lista de módulos e a identidade do curso.
    const course = await db.query.courses.findFirst({
      where: eq(courses.id, courseId),
      columns: { id: true, title: true, level: true, category: true, modules: true },
    });
    if (!course) return NextResponse.json({ error: "Curso não encontrado" }, { status: 404 });

    const mode = new URL(request.url).searchParams.get("mode");
    const foundModules = await db.query.modules.findMany({
      where: eq(modules.courseId, mode === "trash" ? trashCourseId(courseId) : courseId),
      orderBy: asc(modules.order),
    });
    const courseModules = mode === "trash" ? foundModules.filter((row) => !isLessonTrashContainer(row)) : foundModules;
    const withCounts = await Promise.all(courseModules.map(async (row) => ({
      ...row,
      lessonCount: (await db.query.lessons.findMany({ where: eq(lessons.moduleId, row.id), columns: { id: true } })).length,
    })));
    return NextResponse.json({ course, modules: withCounts });
  } catch (error) {
    console.error("Error fetching course modules:", error);
    return NextResponse.json({ error: "Não foi possível carregar os módulos" }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const courseId = await getCourseId(context);
    if (!courseId) return NextResponse.json({ error: "ID do curso inválido" }, { status: 400 });
    if (!(await canManageCourse(session, courseId))) return NextResponse.json({ error: "Acesso restrito a este curso." }, { status: 403 });
    const course = await db.query.courses.findFirst({ where: eq(courses.id, courseId) });
    if (!course) return NextResponse.json({ error: "Curso não encontrado" }, { status: 404 });

    const body = await request.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) return NextResponse.json({ error: "O título do módulo é obrigatório" }, { status: 400 });

    const existingModules = await db.query.modules.findMany({
      where: eq(modules.courseId, courseId),
      orderBy: asc(modules.order),
    });
    const requestedOrder = Number(body.order);
    const nextOrder = Number.isInteger(requestedOrder) && requestedOrder > 0
      ? requestedOrder
      : existingModules.length + 1;

    const [created] = await db.insert(modules).values({
      courseId,
      title,
      description: typeof body.description === "string" ? body.description.trim() : null,
      order: nextOrder,
    }).returning();

    if (!created) return NextResponse.json({ error: "Módulo não criado" }, { status: 500 });
    const moduleCount = await syncCourseModuleCount(courseId);
    return NextResponse.json({ module: created, moduleCount }, { status: 201 });
  } catch (error) {
    console.error("Error creating course module:", error);
    return NextResponse.json({ error: "Não foi possível criar o módulo" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const courseId = await getCourseId(context);
    if (!courseId) return NextResponse.json({ error: "ID do curso inválido" }, { status: 400 });
    if (!(await canManageCourse(session, courseId))) return NextResponse.json({ error: "Acesso restrito a este curso." }, { status: 403 });
    const body = await request.json();
    const moduleIds = Array.isArray(body.moduleIds) ? body.moduleIds.map(Number) : [];
    if (moduleIds.length === 0 || moduleIds.some((id: number) => !Number.isInteger(id) || id <= 0)) {
      return NextResponse.json({ error: "moduleIds deve conter IDs válidos" }, { status: 400 });
    }

    const existingModules = await db.query.modules.findMany({
      where: eq(modules.courseId, courseId),
      columns: { id: true },
    });
    const existingIds = existingModules.map((module) => module.id);
    if (!isCompleteOrder(moduleIds, existingIds)) {
      return NextResponse.json({ error: "A ordem enviada não corresponde aos módulos do curso" }, { status: 400 });
    }

    for (const [index, moduleId] of moduleIds.entries()) {
      await db.update(modules)
        .set({ order: index + 1, updatedAt: new Date() })
        .where(and(eq(modules.id, moduleId), eq(modules.courseId, courseId)));
    }

    const updatedModules = await db.query.modules.findMany({
      where: eq(modules.courseId, courseId),
      orderBy: asc(modules.order),
    });
    return NextResponse.json({ modules: updatedModules });
  } catch (error) {
    console.error("Error reordering course modules:", error);
    return NextResponse.json({ error: "Não foi possível salvar a ordem dos módulos" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const courseId = await getCourseId(context);
    if (!courseId) return NextResponse.json({ error: "ID do curso inválido" }, { status: 400 });
    if (!(await canManageCourse(session, courseId))) return NextResponse.json({ error: "Acesso restrito a este curso." }, { status: 403 });
    const params = new URL(request.url).searchParams;
    const moduleId = Number(params.get("moduleId"));
    const permanent = params.get("permanent") === "true";
    const restore = params.get("restore") === "true";
    const confirmImpact = params.get("confirmImpact") === "true";
    if (!Number.isInteger(moduleId) || moduleId <= 0) return NextResponse.json({ error: "moduleId válido é obrigatório." }, { status: 400 });
    if (permanent && !(await requireSuperAdmin())) {
      return NextResponse.json({ error: "A exclusão definitiva de módulo é exclusiva do superadministrador." }, { status: 403 });
    }
    const moduleRow = await db.query.modules.findFirst({ where: eq(modules.id, moduleId) });
    if (!moduleRow || isLessonTrashContainer(moduleRow) || ![courseId, trashCourseId(courseId)].includes(moduleRow.courseId)) {
      return NextResponse.json({ error: "Módulo não encontrado neste curso." }, { status: 404 });
    }
    const inTrash = moduleRow.courseId === trashCourseId(courseId);
    if ((permanent || restore) && !inTrash) {
      return NextResponse.json({ error: "Este módulo não está na lixeira. Mova-o para a lixeira antes de restaurar ou excluir definitivamente.", code: "MODULE_NOT_IN_TRASH" }, { status: 409 });
    }
    if (!permanent && !restore && inTrash) {
      return NextResponse.json({ error: "Este módulo já está na lixeira.", code: "MODULE_ALREADY_IN_TRASH" }, { status: 409 });
    }
    const moduleLessons = await db.query.lessons.findMany({ where: eq(lessons.moduleId, moduleId), columns: { id: true } });
    const lessonIds = moduleLessons.map((row) => row.id);
    const impact = await getLessonModuleImpact(courseId, lessonIds);

    if (restore) {
      const active = await db.query.modules.findMany({ where: eq(modules.courseId, courseId), orderBy: asc(modules.order) });
      const [restored] = await db.update(modules)
        .set({ courseId, order: active.length + 1, updatedAt: new Date() })
        .where(and(eq(modules.id, moduleId), eq(modules.courseId, trashCourseId(courseId))))
        .returning();
      const moduleCount = await syncCourseModuleCount(courseId);
      await auditTrash(session.user.email, "restore_module", moduleRow.title, `Módulo restaurado da lixeira com ${lessonIds.length} aula(s); vínculos: ${describeLessonModuleImpact(impact)}.`);
      return NextResponse.json({ module: { ...restored, lessonCount: lessonIds.length }, moduleCount, impact, message: "Módulo restaurado." });
    }
    if (permanent) {
      if (impact.blockingTotal > 0) {
        return NextResponse.json({ error: `Exclusão definitiva bloqueada: este módulo tem ${describeLessonModuleImpact(impact)}. Mantenha-o na lixeira para preservar progresso e anotações.`, code: "MODULE_DELETE_BLOCKED_BY_PROGRESS", impact }, { status: 409 });
      }
      if (impact.confirmTotal > 0 && !confirmImpact) {
        return NextResponse.json({ error: `Confirme a exclusão definitiva: ${describeLessonModuleImpact(impact)}.`, code: "MODULE_DELETE_CONFIRM_IMPACT", impact }, { status: 409 });
      }
      await permanentlyDeleteLessons(lessonIds);
      await db.delete(modules).where(and(eq(modules.id, moduleId), eq(modules.courseId, trashCourseId(courseId))));
      const moduleCount = await syncCourseModuleCount(courseId);
      await auditTrash(session.user.email, "permanent_delete_module", moduleRow.title, `Módulo excluído definitivamente da lixeira com ${lessonIds.length} aula(s); vínculos: ${describeLessonModuleImpact(impact)}.`);
      return NextResponse.json({ deletedModuleId: moduleId, moduleCount, impact, message: "Módulo excluído definitivamente." });
    }
    if (impact.confirmTotal > 0 && !confirmImpact) {
      return NextResponse.json({ error: `Confirme mover para a lixeira: ${describeLessonModuleImpact(impact)}. Quem está matriculado perde o acesso a estas aulas enquanto o módulo estiver na lixeira; progresso e anotações ficam guardados.`, code: "MODULE_TRASH_CONFIRM_IMPACT", impact }, { status: 409 });
    }
    const [trashed] = await db.update(modules)
      .set({ courseId: trashCourseId(courseId), updatedAt: new Date() })
      .where(and(eq(modules.id, moduleId), eq(modules.courseId, courseId)))
      .returning();
    const moduleCount = await syncCourseModuleCount(courseId);
    await auditTrash(session.user.email, "soft_delete_module", moduleRow.title, `Módulo movido para a lixeira com ${lessonIds.length} aula(s); vínculos: ${describeLessonModuleImpact(impact)}.`);
    return NextResponse.json({ module: { ...trashed, lessonCount: lessonIds.length }, moduleCount, impact, message: "Módulo movido para a lixeira." });
  } catch (error) {
    console.error("Error deleting course module:", error);
    return NextResponse.json({ error: "Não foi possível excluir o módulo." }, { status: 500 });
  }
}

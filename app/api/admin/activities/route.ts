import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { activities, courses, lessons, modules, userActivityProgress } from "@/drizzle/schema";
import { requireTeacherOrAdmin, canManageCourse } from "@/lib/admin-auth";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { isAdminRole } from "@/lib/role-capabilities";
import { sanitizeAssessmentHtml } from "@/lib/sanitize-assessment-html";
import { parseEsaStage } from "@/lib/esa";
import { parseWritingPromptConfig } from "@/lib/writing";
import { assessmentDescriptionHasContent, isPositiveInt, parseActivityPayload } from "@/lib/avaliacoes-chamada";

type ActivityBody = {
  id?: number;
  courseId?: number;
  title?: string;
  description?: string;
  type?: string;
  dueDate?: string | null;
  esaStage?: string;
  lessonId?: number | null;
  writing?: { genre?: string; objective?: string; minWords?: number; maxWords?: number };
};

/**
 * activities.courseId não tem FK no schema e canManageCourse libera admin
 * para qualquer id: sem esta conferência, criar em curso inexistente ou na
 * lixeira gerava avaliação órfã que sumia da lista (innerJoin) sem erro.
 */
async function validateCourseAndLesson(courseId: number, lessonId: number | null) {
  const course = await db.query.courses.findFirst({
    where: and(eq(courses.id, courseId), isNull(courses.deletedAt)),
    columns: { id: true },
  });
  if (!course) return "Curso não encontrado ou na lixeira. Recarregue a lista de cursos.";
  if (lessonId) {
    const [lesson] = await db
      .select({ id: lessons.id })
      .from(lessons)
      .innerJoin(modules, eq(lessons.moduleId, modules.id))
      .where(and(eq(lessons.id, lessonId), eq(modules.courseId, courseId)))
      .limit(1);
    if (!lesson) return "A aula vinculada não pertence a este curso.";
  }
  return null;
}

export async function GET() {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    // Escopo fail-closed (auditoria A2), igual a POST/PATCH/DELETE desta rota
    // e às rotas irmãs: admin/superadmin lista tudo; professor só lista as
    // atividades (com metadata/gabarito) dos cursos que gerencia por vínculo
    // explícito (dono/atribuído de oferta). Sem vínculo, lista vazia.
    let managedCourseIds: number[] | null = null;
    if (!isAdminRole(session.user.role)) {
      if (!session.user.id) return NextResponse.json({ activities: [] });
      managedCourseIds = await getTeacherManagedCourseIds(session.user.id);
      if (managedCourseIds.length === 0) return NextResponse.json({ activities: [] });
    }

    const query = db.select({
      id: activities.id,
      courseId: activities.courseId,
      title: activities.title,
      description: activities.description,
      type: activities.type,
      esaStage: activities.esaStage,
      lessonId: activities.lessonId,
      metadata: activities.metadata,
      dueDate: activities.dueDate,
      createdAt: activities.createdAt,
      courseTitle: courses.title,
    }).from(activities).innerJoin(courses, eq(activities.courseId, courses.id));
    const rows = await (managedCourseIds
      ? query.where(inArray(activities.courseId, managedCourseIds)).orderBy(desc(activities.createdAt))
      : query.orderBy(desc(activities.createdAt)));

    return NextResponse.json({ activities: rows });
  } catch (error) {
    console.error("Erro ao carregar avaliações:", error);
    return NextResponse.json({ error: "Não foi possível carregar as avaliações." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    const body = await request.json().catch(() => null) as ActivityBody | null;
    const parsed = parseActivityPayload(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { courseId, title, description, type, dueDate, lessonId } = parsed.value;

    const allowed = await canManageCourse(session, courseId);
    if (!allowed) {
      return NextResponse.json({ error: "Você não possui permissão para gerenciar atividades neste curso." }, { status: 403 });
    }
    const courseError = await validateCourseAndLesson(courseId, lessonId);
    if (courseError) return NextResponse.json({ error: courseError }, { status: 400 });

    // Sanitiza o HTML do enunciado antes de salvar (Item 12) e confere o
    // resultado: enunciado só com script/lixo sanitiza para vazio.
    const cleanDescription = sanitizeAssessmentHtml(description);
    if (!assessmentDescriptionHasContent(cleanDescription)) {
      return NextResponse.json({ error: "Escreva o enunciado ou insira uma imagem na avaliação." }, { status: 400 });
    }

    const created = await db.insert(activities).values({
      courseId,
      title,
      description: cleanDescription,
      type,
      esaStage: parseEsaStage(body?.esaStage),
      lessonId,
      metadata: type === "writing"
        ? { writing: parseWritingPromptConfig({ writing: body?.writing }) }
        : {},
      dueDate,
    }).returning();

    return NextResponse.json({ activity: created[0] }, { status: 201 });
  } catch (error) {
    console.error("Erro ao criar avaliação:", error);
    return NextResponse.json({ error: "Não foi possível salvar a avaliação." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    const body = await request.json().catch(() => null) as ActivityBody | null;
    if (!body || !isPositiveInt(body.id)) {
      return NextResponse.json({ error: "Avaliação inválida." }, { status: 400 });
    }
    const parsed = parseActivityPayload(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { courseId, title, description, type, dueDate, lessonId } = parsed.value;

    const existing = await db.query.activities.findFirst({ where: eq(activities.id, body.id) });
    if (!existing) return NextResponse.json({ error: "Avaliação não encontrada." }, { status: 404 });

    // Editar exige gerenciar o curso atual E o curso de destino (mover
    // avaliação para curso alheio não pode vazar gabarito/metadata).
    const [allowedFrom, allowedTo] = await Promise.all([
      canManageCourse(session, existing.courseId),
      canManageCourse(session, courseId),
    ]);
    if (!allowedFrom || !allowedTo) {
      return NextResponse.json({ error: "Você não possui permissão para editar esta avaliação." }, { status: 403 });
    }
    const courseError = await validateCourseAndLesson(courseId, lessonId);
    if (courseError) return NextResponse.json({ error: courseError }, { status: 400 });

    const cleanDescription = sanitizeAssessmentHtml(description);
    if (!assessmentDescriptionHasContent(cleanDescription)) {
      return NextResponse.json({ error: "Escreva o enunciado ou insira uma imagem na avaliação." }, { status: 400 });
    }

    // Metadata existente (gabarito, subtasks, anexos) é preservado; só a
    // configuração de writing é atualizada quando o tipo é writing.
    const metadata = { ...(existing.metadata ?? {}) } as Record<string, unknown>;
    if (type === "writing") {
      metadata.writing = parseWritingPromptConfig({ writing: body.writing ?? (metadata.writing as ActivityBody["writing"]) });
    }

    const [updated] = await db.update(activities).set({
      courseId,
      title,
      description: cleanDescription,
      type,
      esaStage: body.esaStage === undefined ? existing.esaStage : parseEsaStage(body.esaStage),
      lessonId,
      metadata: metadata as typeof existing.metadata,
      dueDate,
    }).where(eq(activities.id, body.id)).returning();
    if (!updated) return NextResponse.json({ error: "Avaliação não encontrada." }, { status: 404 });

    return NextResponse.json({ activity: updated });
  } catch (error) {
    console.error("Erro ao editar avaliação:", error);
    return NextResponse.json({ error: "Não foi possível editar a avaliação." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    const id = Number(new URL(request.url).searchParams.get("id"));
    if (!isPositiveInt(id)) return NextResponse.json({ error: "ID inválido." }, { status: 400 });

    const activity = await db.query.activities.findFirst({ where: eq(activities.id, id) });
    if (!activity) return NextResponse.json({ error: "Atividade não encontrada." }, { status: 404 });

    const allowed = await canManageCourse(session, activity.courseId);
    if (!allowed) {
      return NextResponse.json({ error: "Você não possui permissão para excluir esta atividade." }, { status: 403 });
    }

    // Entrega/progresso de aluno não some em silêncio: userActivityProgress
    // não tem FK para activities, então excluir deixaria órfãos invisíveis.
    const [submission] = await db
      .select({ id: userActivityProgress.id })
      .from(userActivityProgress)
      .where(eq(userActivityProgress.activityId, id))
      .limit(1);
    if (submission) {
      return NextResponse.json(
        { error: "Esta avaliação já tem entrega ou progresso de aluno e não pode ser excluída. Edite o enunciado ou o prazo, se precisar corrigir." },
        { status: 409 },
      );
    }

    const deleted = await db.delete(activities).where(eq(activities.id, id)).returning({ id: activities.id });
    if (!deleted.length) return NextResponse.json({ error: "Atividade não encontrada." }, { status: 404 });
    return NextResponse.json({ ok: true, deleted: deleted[0].id });
  } catch (error) {
    console.error("Erro ao excluir avaliação:", error);
    return NextResponse.json({ error: "Não foi possível excluir a avaliação." }, { status: 500 });
  }
}

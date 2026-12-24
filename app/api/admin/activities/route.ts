import { NextRequest, NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { activities, courses } from "@/drizzle/schema";
import { requireTeacherOrAdmin, canManageCourse } from "@/lib/admin-auth";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { isAdminRole } from "@/lib/role-capabilities";
import { sanitizeAssessmentHtml } from "@/lib/sanitize-assessment-html";
import { parseEsaStage } from "@/lib/esa";
import { parseWritingPromptConfig } from "@/lib/writing";

export async function GET() {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  // Escopo fail-closed (auditoria A2), igual a POST/DELETE desta rota e às
  // rotas irmãs: admin/superadmin lista tudo; professor só lista as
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
}

export async function POST(request: NextRequest) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    const body = await request.json() as {
      courseId?: number;
      title?: string;
      description?: string;
      type?: "quiz" | "exercise" | "assignment" | "speaking" | "listening" | "writing";
      dueDate?: string;
      esaStage?: string;
      lessonId?: number;
      writing?: { genre?: string; objective?: string; minWords?: number; maxWords?: number };
    };
    if (!body.courseId || !body.title?.trim() || !body.description?.trim() || !body.type) {
      return NextResponse.json({ error: "Curso, título, enunciado e tipo são obrigatórios." }, { status: 400 });
    }

    // Validar isolamento por curso para o professor
    const allowed = await canManageCourse(session, Number(body.courseId));
    if (!allowed) {
      return NextResponse.json({ error: "Você não possui permissão para gerenciar atividades neste curso." }, { status: 403 });
    }

    const created = await db.insert(activities).values({
      courseId: Number(body.courseId),
      title: body.title.trim(),
      // Sanitiza o HTML do enunciado antes de salvar (Item 12). A
      // renderização sanitiza de novo (defesa em profundidade).
      description: sanitizeAssessmentHtml(body.description),
      type: body.type,
      esaStage: parseEsaStage(body.esaStage),
      lessonId: Number.isInteger(body.lessonId) && Number(body.lessonId) > 0 ? Number(body.lessonId) : null,
      metadata: body.type === "writing"
        ? { writing: parseWritingPromptConfig({ writing: body.writing }) }
        : {},
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
    }).returning();

    return NextResponse.json({ activity: created[0] }, { status: 201 });
  } catch (error) {
    console.error("Erro ao criar avaliação:", error);
    return NextResponse.json({ error: "Não foi possível salvar a avaliação." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "ID inválido." }, { status: 400 });

  const activity = await db.query.activities.findFirst({ where: eq(activities.id, id) });
  if (!activity) return NextResponse.json({ error: "Atividade não encontrada." }, { status: 404 });

  const allowed = await canManageCourse(session, activity.courseId);
  if (!allowed) {
    return NextResponse.json({ error: "Você não possui permissão para excluir esta atividade." }, { status: 403 });
  }

  await db.delete(activities).where(eq(activities.id, id));
  return NextResponse.json({ ok: true });
}

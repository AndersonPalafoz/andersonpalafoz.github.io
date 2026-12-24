import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { activities, courseSessions, lessons, materials, modules } from "@/drizzle/schema";
import { requireTeacherOrAdmin, canManageCourse } from "@/lib/admin-auth";
import {
  isMigration0094Applied,
  loadTrailCourse,
  MIGRATION_0094_GATE_CODE,
  MIGRATION_0094_GATE_MESSAGE,
} from "@/lib/course-trail-server";
import { parseTrailSessionPayload } from "@/lib/course-trail";

async function authorize(courseId: number, sessionId: number) {
  const session = await requireTeacherOrAdmin();
  if (!session) {
    return { response: NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 }) };
  }
  if (!(await isMigration0094Applied())) {
    return {
      response: NextResponse.json(
        { error: MIGRATION_0094_GATE_MESSAGE, code: MIGRATION_0094_GATE_CODE },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }
  const course = await loadTrailCourse(courseId);
  if (!course) {
    return { response: NextResponse.json({ error: "Curso não encontrado." }, { status: 404 }) };
  }
  if (!(await canManageCourse(session, courseId))) {
    return {
      response: NextResponse.json(
        { error: "Professores só gerenciam a trilha dos próprios cursos." },
        { status: 403 },
      ),
    };
  }
  const [existing] = await db
    .select()
    .from(courseSessions)
    .where(
      and(
        eq(courseSessions.id, sessionId),
        eq(courseSessions.courseId, courseId),
        isNull(courseSessions.deletedAt),
      ),
    )
    .limit(1);
  if (!existing) {
    return { response: NextResponse.json({ error: "Sessão não encontrada nesta trilha." }, { status: 404 }) };
  }
  return { session, course, existing };
}

function parseIds(params: { id: string; sessionId: string }) {
  const courseId = Number(params.id);
  const sessionId = Number(params.sessionId);
  return Number.isInteger(courseId) && courseId > 0 && Number.isInteger(sessionId) && sessionId > 0
    ? { courseId, sessionId }
    : null;
}

/** Edita plano de aula/roteiro da sessão; versão sobe a cada edição. */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; sessionId: string }> },
) {
  const ids = parseIds(await params);
  if (!ids) return NextResponse.json({ error: "Curso ou sessão inválidos." }, { status: 400 });
  const auth = await authorize(ids.courseId, ids.sessionId);
  if (auth.response) return auth.response;

  const parsed = parseTrailSessionPayload(await request.json().catch(() => ({})), {
    partial: true,
  });
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const data = parsed.data;
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nada para atualizar." }, { status: 400 });
  }

  const nextStatus = data.status ?? auth.existing!.status;
  const nextObjective =
    data.objectiveStudent !== undefined ? data.objectiveStudent : auth.existing!.objectiveStudent;
  if (nextStatus === "ready" && !nextObjective) {
    return NextResponse.json(
      { error: "Sessão pronta precisa do objetivo do aluno." },
      { status: 400 },
    );
  }
  if (data.moduleId) {
    const [moduleRow] = await db
      .select({ id: modules.id })
      .from(modules)
      .where(and(eq(modules.id, data.moduleId), eq(modules.courseId, ids.courseId)))
      .limit(1);
    if (!moduleRow) return NextResponse.json({ error: "Módulo não pertence a este curso." }, { status: 400 });
  }
  if (data.lessonId) {
    const [lessonRow] = await db
      .select({ moduleId: lessons.moduleId })
      .from(lessons)
      .where(eq(lessons.id, data.lessonId))
      .limit(1);
    const owner = lessonRow
      ? await db
          .select({ id: modules.id })
          .from(modules)
          .where(and(eq(modules.id, lessonRow.moduleId), eq(modules.courseId, ids.courseId)))
          .limit(1)
      : [];
    if (!lessonRow || owner.length === 0) {
      return NextResponse.json({ error: "Aula não pertence a este curso." }, { status: 400 });
    }
  }

  try {
    const [updated] = await db
      .update(courseSessions)
      .set({
        ...data,
        version: (auth.existing!.version ?? 1) + 1,
        updatedAt: new Date(),
      })
      .where(eq(courseSessions.id, ids.sessionId))
      .returning();
    return NextResponse.json({ session: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("course_sessions_course_order_idx") || message.includes("duplicate key")) {
      return NextResponse.json(
        { error: "Já existe uma sessão nesta ordem. Use a reordenação da trilha." },
        { status: 409 },
      );
    }
    console.error("Error updating trail session:", error);
    return NextResponse.json({ error: "Não foi possível atualizar a sessão." }, { status: 500 });
  }
}

/**
 * Exclusão suave da sessão SEM orfanar os itens: material/atividade
 * ligados voltam para "sem sessão" (sessionId = null) na mesma transação.
 * Manter o sessionId apontando para a sessão excluída fazia os itens
 * sumirem da trilha — nem na sessão (excluída) nem entre os sem sessão.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; sessionId: string }> },
) {
  const ids = parseIds(await params);
  if (!ids) return NextResponse.json({ error: "Curso ou sessão inválidos." }, { status: 400 });
  const auth = await authorize(ids.courseId, ids.sessionId);
  if (auth.response) return auth.response;
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(materials)
      .set({ sessionId: null })
      .where(and(eq(materials.sessionId, ids.sessionId), eq(materials.courseId, ids.courseId)));
    await tx
      .update(activities)
      .set({ sessionId: null })
      .where(and(eq(activities.sessionId, ids.sessionId), eq(activities.courseId, ids.courseId)));
    await tx
      .update(courseSessions)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(courseSessions.id, ids.sessionId), eq(courseSessions.courseId, ids.courseId)));
  });
  return NextResponse.json({ success: true });
}

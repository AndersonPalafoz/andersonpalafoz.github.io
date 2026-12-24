import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull, max } from "drizzle-orm";
import { db } from "@/lib/db";
import { courseSessions, lessons, modules } from "@/drizzle/schema";
import { requireTeacherOrAdmin, canManageCourse } from "@/lib/admin-auth";
import {
  isMigration0094Applied,
  loadTrailCourse,
  loadTrailRows,
  MIGRATION_0094_GATE_CODE,
  MIGRATION_0094_GATE_MESSAGE,
} from "@/lib/course-trail-server";
import { parseTrailSessionPayload, teacherTrailProjection } from "@/lib/course-trail";
import { coursePlanGaps, publicCoursePlanSummary, type CoursePlan } from "@/lib/course-layers";
import {
  COURSE_PURPOSE_DEFINITIONS,
  deriveDisplayModality,
  DISPLAY_MODALITY_LABELS,
  getEspAreaLabel,
  isCoursePurpose,
} from "@/lib/course-purposes";

function gateResponse() {
  return NextResponse.json(
    { error: MIGRATION_0094_GATE_MESSAGE, code: MIGRATION_0094_GATE_CODE },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

async function authorize(courseId: number) {
  const session = await requireTeacherOrAdmin();
  if (!session) {
    return { response: NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 }) };
  }
  // Gate antes de qualquer consulta nas tabelas da 0094.
  if (!(await isMigration0094Applied())) return { response: gateResponse() };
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
  return { session, course };
}

function courseSummary(course: NonNullable<Awaited<ReturnType<typeof loadTrailCourse>>>) {
  const modality = deriveDisplayModality(course);
  const plan = (course.syllabus ?? null) as CoursePlan | null;
  return {
    id: course.id,
    title: course.title,
    level: course.level,
    purpose: isCoursePurpose(course.purpose) ? course.purpose : null,
    purposeLabel: isCoursePurpose(course.purpose)
      ? COURSE_PURPOSE_DEFINITIONS[course.purpose].label
      : null,
    espArea: course.espArea,
    espAreaLabel: getEspAreaLabel(course.espArea),
    targetOutcome: course.targetOutcome,
    displayModality: modality,
    displayModalityLabel: DISPLAY_MODALITY_LABELS[modality],
    coursePlan: plan,
    coursePlanGaps: coursePlanGaps(plan),
    publicPlanSummary: publicCoursePlanSummary(plan),
  };
}

/** Trilha completa do professor: sessões, camadas agrupadas e lacunas. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const courseId = Number((await params).id);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
  }
  const auth = await authorize(courseId);
  if (auth.response) return auth.response;
  const rows = await loadTrailRows(courseId);
  // Órfãos legados (sessionId de sessão já excluída, de antes da correção
  // do DELETE) também são "sem sessão" — senão continuam invisíveis.
  const liveSessionIds = new Set(rows.sessions.map((session) => session.id));
  const isUnassigned = (sessionId: number | null) => sessionId === null || !liveSessionIds.has(sessionId);
  return NextResponse.json(
    {
      course: courseSummary(auth.course!),
      modules: rows.modules,
      sessions: teacherTrailProjection(rows.sessions, rows.materials, rows.activities),
      unassignedMaterials: rows.materials.filter((material) => isUnassigned(material.sessionId)),
      unassignedActivities: rows.activities.filter((activity) => isUnassigned(activity.sessionId)),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

/** Nova sessão da trilha (molde vazio; conteúdo é do professor). */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const courseId = Number((await params).id);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
  }
  const auth = await authorize(courseId);
  if (auth.response) return auth.response;

  const parsed = parseTrailSessionPayload(await request.json().catch(() => ({})));
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const data = parsed.data;

  if (data.moduleId) {
    const [moduleRow] = await db
      .select({ id: modules.id })
      .from(modules)
      .where(and(eq(modules.id, data.moduleId), eq(modules.courseId, courseId)))
      .limit(1);
    if (!moduleRow) return NextResponse.json({ error: "Módulo não pertence a este curso." }, { status: 400 });
  }
  if (data.lessonId) {
    const [lessonRow] = await db
      .select({ id: lessons.id, moduleId: lessons.moduleId })
      .from(lessons)
      .where(eq(lessons.id, data.lessonId))
      .limit(1);
    const lessonModule = lessonRow
      ? await db
          .select({ id: modules.id })
          .from(modules)
          .where(and(eq(modules.id, lessonRow.moduleId), eq(modules.courseId, courseId)))
          .limit(1)
      : [];
    if (!lessonRow || lessonModule.length === 0) {
      return NextResponse.json({ error: "Aula não pertence a este curso." }, { status: 400 });
    }
  }

  let order = data.order;
  if (order === undefined) {
    const [row] = await db
      .select({ value: max(courseSessions.order) })
      .from(courseSessions)
      .where(and(eq(courseSessions.courseId, courseId), isNull(courseSessions.deletedAt)));
    order = (row?.value ?? 0) + 1;
  }

  try {
    const [created] = await db
      .insert(courseSessions)
      .values({
        courseId,
        moduleId: data.moduleId ?? null,
        lessonId: data.lessonId ?? null,
        order,
        title: data.title!,
        objectiveStudent: data.objectiveStudent ?? null,
        objectiveTeacher: data.objectiveTeacher ?? null,
        content: data.content ?? null,
        assessment: data.assessment ?? null,
        scriptSteps: data.scriptSteps ?? null,
        planB: data.planB ?? null,
        durationMinutes: data.durationMinutes ?? null,
        status: data.status ?? "draft",
      })
      .returning();
    return NextResponse.json({ session: created, gaps: parsed.gaps }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("course_sessions_course_order_idx") || message.includes("duplicate key")) {
      return NextResponse.json(
        { error: "Já existe uma sessão nesta ordem. Reordene a trilha ou escolha outra posição." },
        { status: 409 },
      );
    }
    console.error("Error creating trail session:", error);
    return NextResponse.json({ error: "Não foi possível criar a sessão." }, { status: 500 });
  }
}

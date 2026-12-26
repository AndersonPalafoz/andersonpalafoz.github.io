import { NextRequest, NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/admin-auth";
import {
  isMigration0094Applied,
  loadTrailCourse,
  loadTrailRows,
  MIGRATION_0094_GATE_CODE,
  MIGRATION_0094_GATE_MESSAGE,
  resolveTrailActor,
} from "@/lib/course-trail-server";
import { studentTrailProjectionWithLessons } from "@/lib/course-trail";
import { publicCoursePlanSummary, type CoursePlan } from "@/lib/course-layers";
import {
  COURSE_PURPOSE_DEFINITIONS,
  deriveDisplayModality,
  DISPLAY_MODALITY_LABELS,
  getEspAreaLabel,
  isCoursePurpose,
} from "@/lib/course-purposes";

/**
 * Trilha do aluno (Fase 2): só sessões prontas, só objetivo do aluno, só
 * material do aluno. Gabarito, roteiro, plano de aula e objetivo do
 * professor nunca entram neste payload — filtro e sanitize no servidor.
 * Professor dono/admin pode pedir `?preview=aluno` e recebe exatamente
 * esta projeção (prévia como aluno do editor da trilha).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const courseId = Number((await params).id);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
  }
  const auth = await requireApprovedUser();
  if (!auth) {
    return NextResponse.json(
      { error: "Entre com sua conta aprovada para ver a trilha do curso." },
      { status: 401 },
    );
  }
  if (!(await isMigration0094Applied())) {
    return NextResponse.json(
      { error: MIGRATION_0094_GATE_MESSAGE, code: MIGRATION_0094_GATE_CODE },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const course = await loadTrailCourse(courseId);
  if (!course) return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });

  const actor = await resolveTrailActor(course);
  if (!actor) {
    return NextResponse.json(
      { error: "Você ainda não tem acesso a este curso." },
      { status: 403 },
    );
  }
  const preview = request.nextUrl.searchParams.get("preview") === "aluno";
  if (preview && actor.kind !== "teacher") {
    return NextResponse.json(
      { error: "A prévia como aluno é do professor do curso." },
      { status: 403 },
    );
  }

  const rows = await loadTrailRows(courseId);
  const modality = deriveDisplayModality(course);
  // Sessão pronta manda; curso sem sessão pronta (ex.: Gramática A2)
  // mostra as aulas reais em vez de trilha vazia, com a mesma sanitização.
  const trail = studentTrailProjectionWithLessons(
    rows.sessions,
    rows.lessons,
    rows.materials,
    rows.activities,
    { role: "student", isEnrolled: true },
  );
  return NextResponse.json(
    {
      course: {
        id: course.id,
        title: course.title,
        level: course.level,
        purpose: isCoursePurpose(course.purpose) ? course.purpose : null,
        purposeLabel: isCoursePurpose(course.purpose)
          ? COURSE_PURPOSE_DEFINITIONS[course.purpose].label
          : null,
        espAreaLabel: getEspAreaLabel(course.espArea),
        targetOutcome: course.targetOutcome,
        displayModality: modality,
        displayModalityLabel: DISPLAY_MODALITY_LABELS[modality],
        planSummary: publicCoursePlanSummary((course.syllabus ?? null) as CoursePlan | null),
      },
      preview: preview || actor.kind === "teacher",
      source: trail.source,
      sessions: trail.sessions,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

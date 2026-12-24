import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { activities, courses, userActivityProgress, users, writingAttempts } from "@/drizzle/schema";
import { canManageCourse, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { isAdminRole } from "@/lib/role-capabilities";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { parseOptionalWritingScore, parseWritingRubric } from "@/lib/writing";

const noStore = { headers: { "Cache-Control": "private, no-store" } };

/** Fila de correções de Writing: entregues primeiro, depois reescritas/corrigidas. */
export async function GET() {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Escopo ANTES do limite: filtrar depois do limit(200) fazia a fila do
    // professor sumir quando havia 200 entregas mais recentes de outros
    // cursos. Admin vê tudo; professor, só os cursos vinculados por oferta.
    const managedCourseIds = isAdminRole(session.user.role)
      ? null
      : await getTeacherManagedCourseIds(session.user.id);
    if (managedCourseIds !== null && managedCourseIds.length === 0) {
      return NextResponse.json({ queue: [] }, noStore);
    }

    const statusFilter = inArray(writingAttempts.status, ["submitted", "rewrite_requested", "feedback"]);
    const queue = await db
      .select({
        attempt: writingAttempts,
        studentName: users.name,
        studentEmail: users.email,
        activityTitle: activities.title,
        activityDescription: activities.description,
        courseId: activities.courseId,
        courseTitle: courses.title,
      })
      .from(writingAttempts)
      .innerJoin(users, eq(users.id, writingAttempts.userId))
      .innerJoin(activities, eq(activities.id, writingAttempts.activityId))
      .innerJoin(courses, eq(courses.id, activities.courseId))
      .where(managedCourseIds === null ? statusFilter : and(statusFilter, inArray(activities.courseId, managedCourseIds)))
      .orderBy(
        sql`CASE ${writingAttempts.status} WHEN 'submitted' THEN 0 WHEN 'rewrite_requested' THEN 1 ELSE 2 END`,
        desc(writingAttempts.submittedAt),
      )
      .limit(200);

    return NextResponse.json({ queue }, noStore);
  } catch (error) {
    console.error("Error listing writing queue:", error);
    return NextResponse.json({ error: "Não foi possível carregar a fila de Writing." }, { status: 500 });
  }
}

/**
 * Feedback do professor: texto livre + rubrica molde (1–5 ou não avaliado)
 * + nota OPCIONAL (omitida = null, nunca inventada) + pedido de reescrita.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await allowLimitedRequest("writing-feedback-user", String(session.user.id), 30))) {
      return NextResponse.json({ error: "Muitas solicitações em pouco tempo." }, { status: 429 });
    }
    const body = await request.json().catch(() => null);
    const attemptId = Number(body?.attemptId);
    const teacherFeedback = typeof body?.teacherFeedback === "string" ? body.teacherFeedback.trim() : "";
    const requestRewrite = body?.requestRewrite === true;
    const rubric = parseWritingRubric(body?.rubric);
    const score = parseOptionalWritingScore(body?.score);

    if (!Number.isInteger(attemptId) || attemptId <= 0) {
      return NextResponse.json({ error: "attemptId inválido." }, { status: 400 });
    }
    if (rubric === null) {
      return NextResponse.json({ error: "Rubrica inválida: use níveis de 1 a 5 ou deixe sem avaliar." }, { status: 400 });
    }
    if (score === undefined) {
      return NextResponse.json({ error: "Nota inválida: informe de 0 a 100 ou deixe em branco." }, { status: 400 });
    }
    if (!teacherFeedback) {
      return NextResponse.json({ error: "Escreva o feedback para o aluno." }, { status: 400 });
    }
    if (requestRewrite && teacherFeedback.length < 12) {
      return NextResponse.json(
        { error: "Explique em pelo menos 12 caracteres o que o aluno deve reescrever." },
        { status: 400 },
      );
    }

    const attempt = await db.query.writingAttempts.findFirst({
      where: eq(writingAttempts.id, attemptId),
    });
    if (!attempt || attempt.status === "draft") {
      return NextResponse.json({ error: "Entrega não encontrada." }, { status: 404 });
    }
    const activity = await db.query.activities.findFirst({ where: eq(activities.id, attempt.activityId) });
    if (!activity || !(await canManageCourse(session, activity.courseId))) {
      return NextResponse.json({ error: "Você não gerencia o curso desta entrega." }, { status: 403 });
    }

    const status = requestRewrite ? "rewrite_requested" : "feedback";
    const [updated] = await db
      .update(writingAttempts)
      .set({
        teacherFeedback,
        rubric,
        score,
        status,
        feedbackAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(writingAttempts.id, attemptId))
      .returning();

    const progress = await db.query.userActivityProgress.findFirst({
      where: (table, { and }) => and(eq(table.userId, attempt.userId), eq(table.activityId, attempt.activityId)),
    });
    if (progress) {
      await db
        .update(userActivityProgress)
        .set({
          teacherFeedback,
          // Coluna serial não aceita null no tipo; NULL explícito = sem nota.
          score: score === null ? sql`NULL` : score,
          status: requestRewrite ? "in_progress" : "completed",
          completedAt: requestRewrite ? null : new Date(),
        })
        .where(eq(userActivityProgress.id, progress.id));
    }

    return NextResponse.json({ success: true, attempt: updated, rewriteRequested: requestRewrite }, noStore);
  } catch (error) {
    console.error("Error saving writing feedback:", error);
    return NextResponse.json({ error: "Não foi possível salvar o feedback." }, { status: 500 });
  }
}

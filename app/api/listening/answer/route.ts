import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { activities, courses } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";
import { hasCourseProgressAccess } from "@/lib/course-access";
import { gradeListeningAnswers, parseListeningTask } from "@/lib/listening-task";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { activityVisibleToStudent } from "@/lib/task-metadata";

/**
 * Corrige as perguntas de Listening no servidor. O gabarito e a
 * transcrição só são devolvidos depois que o aluno responde a todas as
 * perguntas. Sem migração: as perguntas vivem em activities.metadata.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

    const body = await request.json().catch(() => null);
    const activityId = Number(body?.activityId);
    const answers = body?.answers && typeof body.answers === "object" ? body.answers : null;
    if (!Number.isInteger(activityId) || activityId <= 0 || !answers) {
      return NextResponse.json({ error: "Envie activityId e as respostas." }, { status: 400 });
    }

    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const user = auth.user;
    if (!(await allowLimitedRequest("listening-answer-user", String(user.id), 30))) {
      return NextResponse.json({ error: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." }, { status: 429 });
    }

    const activity = await db.query.activities.findFirst({ where: eq(activities.id, activityId) });
    if (!activity || (user.role === "user" && !activityVisibleToStudent(activity.metadata, user.id))) return NextResponse.json({ error: "Atividade não encontrada." }, { status: 404 });
    if (activity.type !== "listening") {
      return NextResponse.json({ error: "A atividade informada não é de Listening." }, { status: 400 });
    }
    const course = await db.query.courses.findFirst({ where: eq(courses.id, activity.courseId) });
    if (!(await hasCourseProgressAccess(user, course))) {
      return NextResponse.json({ error: "Matricule-se no curso para responder ao Listening." }, { status: 403 });
    }

    const task = parseListeningTask(activity.metadata);
    if (task.questions.length === 0) {
      return NextResponse.json({ error: "Esta atividade de Listening ainda não tem perguntas cadastradas." }, { status: 400 });
    }
    const missing = task.questions.filter((question) => answers[question.id] === undefined);
    if (missing.length > 0) {
      return NextResponse.json({ error: "Responda a todas as perguntas antes de conferir." }, { status: 400 });
    }

    return NextResponse.json(gradeListeningAnswers(task, answers), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Error grading listening answers:", error);
    return NextResponse.json({ error: "Não foi possível corrigir as respostas." }, { status: 500 });
  }
}

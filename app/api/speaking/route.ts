import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { userActivityProgress } from "@/drizzle/schema";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { createSignedLearningAudioUrl, getLearningAudioObjectPath } from "@/lib/learning-storage";
import { speakingAccessScope } from "@/lib/speaking-access";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session?.user) {
      return NextResponse.json({ error: "Acesso restrito a professores e administradores." }, { status: 403 });
    }

    const activityIdParam = request.nextUrl.searchParams.get("activityId");
    const activityId = activityIdParam ? Number(activityIdParam) : null;
    if (activityIdParam && (!Number.isInteger(activityId) || activityId! <= 0)) {
      return NextResponse.json({ error: "Atividade inválida." }, { status: 400 });
    }

    const userId = session.user.id;
    if (!userId) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
    const isAdministrator = session.user.role === "admin" || session.user.role === "super_admin";
    const submissions = await db.query.userActivityProgress.findMany({
      where: and(
        speakingAccessScope(userId, isAdministrator),
        activityId ? eq(userActivityProgress.activityId, activityId) : undefined,
      ),
      with: { user: true, activity: true },
      orderBy: desc(userActivityProgress.submittedAt),
      limit: 500,
    });
    const speakingSubmissions = [];

    for (const submission of submissions) {
      if (!submission.audioResponseUrl?.trim() || !submission.activity) continue;
      const audioPath = getLearningAudioObjectPath(submission.audioResponseUrl);
      if (!audioPath.startsWith(`student-attempt/${submission.userId}/`)) continue;

      speakingSubmissions.push({
        id: submission.id,
        userId: submission.userId,
        studentName: submission.user?.name || submission.user?.email || "Aluno",
        studentEmail: submission.user?.email || "",
        activityId: submission.activityId,
        activityTitle: submission.activity.title || "Prática de Speaking",
        audioUrl: await createSignedLearningAudioUrl(audioPath),
        transcript: "",
        feedback: submission.teacherFeedback || "",
        // Nota vazia é null — nunca vira 0 (nem 100).
        score: submission.score ?? null,
        status: submission.status,
        updatedAt: submission.submittedAt,
      });
    }

    return NextResponse.json({ submissions: speakingSubmissions.slice(0, 50) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error fetching speaking submissions:", error);
    return NextResponse.json({ error: "Erro ao carregar gravações de speaking." }, { status: 500 });
  }
}

export async function POST() {
  return NextResponse.json({ error: "Envie gravações pela rota de tentativas de Speaking." }, { status: 410 });
}

export async function PATCH(request: Request) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session?.user) {
      return NextResponse.json({ error: "Acesso restrito a professores e administradores." }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const progressId = Number(body?.progressId);
    if (!Number.isInteger(progressId) || progressId <= 0) {
      return NextResponse.json({ error: "ID de progresso inválido." }, { status: 400 });
    }

    const userId = session.user.id;
    if (!userId) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
    const isAdministrator = session.user.role === "admin" || session.user.role === "super_admin";

    const feedback = typeof body.feedback === "string" ? body.feedback.trim().slice(0, 5000) : "";
    // Nota omitida ou null = sem nota (null). Nunca inventar 100.
    const score = body.score === undefined || body.score === null || body.score === "" ? null : Number(body.score);
    if (score !== null && (!Number.isFinite(score) || score < 0 || score > 100)) {
      return NextResponse.json({ error: "A nota deve estar entre 0 e 100." }, { status: 400 });
    }

    const [updated] = await db.update(userActivityProgress)
      .set({ teacherFeedback: feedback, score, status: "completed" })
      .where(and(
        eq(userActivityProgress.id, progressId),
        speakingAccessScope(userId, isAdministrator),
      ))
      .returning();

    if (!updated) return NextResponse.json({ error: "Submissão não encontrada." }, { status: 404 });
    return NextResponse.json({ success: true, progress: updated }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error grading speaking submission:", error);
    return NextResponse.json({ error: "Erro ao salvar avaliação do professor." }, { status: 500 });
  }
}

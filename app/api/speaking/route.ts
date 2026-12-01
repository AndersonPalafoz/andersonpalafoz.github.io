import { NextResponse, type NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { and, desc, eq } from "drizzle-orm";
import { activities, userActivityProgress, users } from "@/drizzle/schema";
import { canManageCourse, canManageCourseOffer, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { createSignedLearningAudioUrl } from "@/lib/learning-storage";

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

    const submissions = await db.query.userActivityProgress.findMany({
      where: activityId ? eq(userActivityProgress.activityId, activityId) : undefined,
      with: { user: true, activity: true },
      orderBy: desc(userActivityProgress.submittedAt),
      limit: 500,
    });
    const isAdministrator = session.user.role === "admin" || session.user.role === "super_admin";
    const permissionCache = new Map<string, boolean>();
    const speakingSubmissions = [];

    for (const submission of submissions) {
      if (!submission.audioResponseUrl?.trim() || !submission.activity) continue;
      if (!isAdministrator) {
        const activity = submission.activity;
        const key = `${activity.courseId}:${activity.offerId ?? "legacy"}`;
        let permitted = permissionCache.get(key);
        if (permitted === undefined) {
          permitted = activity.offerId
            ? await canManageCourseOffer(session, activity.offerId)
            : await canManageCourse(session, activity.courseId);
          permissionCache.set(key, permitted);
        }
        if (!permitted) continue;
      }

      speakingSubmissions.push({
        id: submission.id,
        userId: submission.userId,
        studentName: submission.user?.name || submission.user?.email || "Aluno",
        studentEmail: submission.user?.email || "",
        activityId: submission.activityId,
        activityTitle: submission.activity.title || "Prática de Speaking",
        audioUrl: await createSignedLearningAudioUrl(submission.audioResponseUrl),
        transcript: "",
        feedback: submission.teacherFeedback || "",
        score: submission.score || 0,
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

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Faça login para enviar sua gravação." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || !body.activityId || !body.audioUrl) {
      return NextResponse.json({ error: "Atividade e URL do áudio são obrigatórias." }, { status: 400 });
    }

    const user = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
    if (!user) return NextResponse.json({ error: "Usuário não encontrado." }, { status: 401 });

    const activityId = Number(body.activityId);
    const audioUrl = String(body.audioUrl);
    const submissionText = body.transcript ? String(body.transcript) : "";

    // Verificar se já existe progresso para esta atividade
    const existing = await db.query.userActivityProgress.findFirst({
      where: and(eq(userActivityProgress.userId, user.id), eq(userActivityProgress.activityId, activityId)),
    });

    if (existing) {
      const [updated] = await db.update(userActivityProgress)
        .set({
          audioResponseUrl: audioUrl,
          status: "in_progress",
          submittedAt: new Date(),
        })
        .where(eq(userActivityProgress.id, existing.id))
        .returning();
      return NextResponse.json({ success: true, progress: updated });
    } else {
      const [inserted] = await db.insert(userActivityProgress).values({
        userId: user.id,
        activityId,
        audioResponseUrl: audioUrl,
        status: "in_progress",
        score: 0,
        submittedAt: new Date(),
      }).returning();
      return NextResponse.json({ success: true, progress: inserted });
    }
  } catch (error) {
    console.error("Error saving speaking submission:", error);
    return NextResponse.json({ error: "Erro ao salvar áudio da atividade." }, { status: 500 });
  }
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

    const progress = await db.query.userActivityProgress.findFirst({
      where: eq(userActivityProgress.id, progressId),
      with: { activity: true },
    });
    if (!progress?.activity) return NextResponse.json({ error: "Submissão não encontrada." }, { status: 404 });

    const isAdministrator = session.user.role === "admin" || session.user.role === "super_admin";
    if (!isAdministrator) {
      const allowed = progress.activity.offerId
        ? await canManageCourseOffer(session, progress.activity.offerId)
        : await canManageCourse(session, progress.activity.courseId);
      if (!allowed) return NextResponse.json({ error: "Submissão não encontrada." }, { status: 404 });
    }

    const feedback = typeof body.feedback === "string" ? body.feedback.trim().slice(0, 5000) : "";
    const score = body.score !== undefined ? Number(body.score) : 100;
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      return NextResponse.json({ error: "A nota deve estar entre 0 e 100." }, { status: 400 });
    }

    const [updated] = await db.update(userActivityProgress)
      .set({ teacherFeedback: feedback, score, status: "completed" })
      .where(and(
        eq(userActivityProgress.id, progressId),
        eq(userActivityProgress.activityId, progress.activityId),
      ))
      .returning();

    if (!updated) return NextResponse.json({ error: "Submissão não encontrada." }, { status: 404 });
    return NextResponse.json({ success: true, progress: updated }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error grading speaking submission:", error);
    return NextResponse.json({ error: "Erro ao salvar avaliação do professor." }, { status: 500 });
  }
}

import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { analyzeSpeakingAudio } from "@/lib/ai-pronunciation";
import { createSpeakingAttempt, db, getSpeakingAttempts } from "@/lib/db";
import { activityVisibleToStudent } from "@/lib/task-metadata";
import { activities, courses, eventLogs, speakingAttempts, userActivityProgress } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";
import { hasCourseProgressAccess } from "@/lib/course-access";
import { createSignedLearningAudioUrl, deleteLearningAudio, getLearningAudioObjectPath, SPEAKING_AUDIO_MAX_BYTES, uploadLearningAudio } from "@/lib/learning-storage";
import { readLimitedFormData } from "@/lib/api-body";

// Tentativa legada com caminho inválido degrada o áudio para vazio em vez
// de derrubar o histórico inteiro de Speaking.
async function signedAttempt<T extends { userId: number; audioResponseUrl: string; teacherAudioFeedbackUrl: string | null }>(attempt: T) {
  let audioResponseUrl = "";
  try {
    const audioPath = getLearningAudioObjectPath(attempt.audioResponseUrl);
    if (audioPath.startsWith(`student-attempt/${attempt.userId}/`)) {
      audioResponseUrl = await createSignedLearningAudioUrl(audioPath);
    }
  } catch { audioResponseUrl = ""; }
  let teacherAudioFeedbackUrl: string | null = null;
  try {
    const feedbackPath = attempt.teacherAudioFeedbackUrl ? getLearningAudioObjectPath(attempt.teacherAudioFeedbackUrl) : null;
    if (feedbackPath && feedbackPath.startsWith("teacher-feedback/")) {
      teacherAudioFeedbackUrl = await createSignedLearningAudioUrl(feedbackPath);
    }
  } catch { teacherAudioFeedbackUrl = null; }
  return { ...attempt, audioResponseUrl, teacherAudioFeedbackUrl };
}
import { UploadValidationError } from "@/lib/upload-content";
import { ACTIVITY_COMPLETION_XP, awardCompletionXp, checkAndAwardStreakBonus } from "@/lib/gamification";
import { awardEligibleMedals } from "@/lib/medal-evaluate";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { hasSpeakingConsent, SPEAKING_CONSENT_ERROR } from "@/lib/consent-guardrails";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    const activityId = Number(request.nextUrl.searchParams.get("activityId"));
    if (!Number.isInteger(activityId) || activityId <= 0) return NextResponse.json({ error: "activityId inválido." }, { status: 400 });

    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const user = auth.user;
    const attempts = await getSpeakingAttempts(user.id, activityId);
    // A nota mora no progresso da atividade (tentativa mais recente).
    // Nota vazia continua null — nunca vira 0.
    const progress = await db.query.userActivityProgress.findFirst({
      where: (table) => and(eq(table.userId, user.id), eq(table.activityId, activityId)),
    });
    return NextResponse.json({
      attempts: await Promise.all(attempts.map(signedAttempt)),
      score: progress?.score ?? null,
      status: progress?.status ?? null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error listing speaking attempts:", error);
    return NextResponse.json({ error: "Não foi possível carregar o histórico de Speaking." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    const parsedForm = await readLimitedFormData(request, SPEAKING_AUDIO_MAX_BYTES + 512 * 1024);
    if (!parsedForm.ok) return NextResponse.json({ error: parsedForm.error }, { status: parsedForm.status });
    const formData = parsedForm.formData;
    const activityId = Number(formData.get("activityId"));
    const audio = formData.get("audio");
    const transcript = String(formData.get("transcript") || "").trim() || null;
    if (!Number.isInteger(activityId) || activityId <= 0 || !(audio instanceof File)) {
      return NextResponse.json({ error: "Envie activityId e um arquivo de áudio válido." }, { status: 400 });
    }
    if (transcript && transcript.length > 5000) {
      return NextResponse.json({ error: "A transcrição deve ter no máximo 5.000 caracteres." }, { status: 400 });
    }

    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const user = auth.user;
    if (!(await allowLimitedRequest("speaking-attempt-user", String(user.id), 10))) return NextResponse.json({ error: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." }, { status: 429 });
    const activity = await db.query.activities.findFirst({ where: eq(activities.id, activityId) });
    if (!activity || (user.role === "user" && !activityVisibleToStudent(activity.metadata, user.id))) return NextResponse.json({ error: "Atividade ou usuário não encontrado." }, { status: 404 });
    if (activity.type !== "speaking") return NextResponse.json({ error: "A atividade informada não é de Speaking." }, { status: 400 });
    const course = await db.query.courses.findFirst({ where: eq(courses.id, activity.courseId) });
    if (!(await hasCourseProgressAccess(user, course))) {
      return NextResponse.json({ error: "Matricule-se no curso para registrar Speaking e progresso." }, { status: 403 });
    }

    // P0 LGPD/menor: opt-in separado a cada envio, conferido antes de
    // qualquer upload. Sem schema novo, a prova persistente por
    // tentativa fica no gate docs/p0-cdc-lgpd-gates-20261226.md.
    if (!hasSpeakingConsent(formData.get("speakingConsent"))) {
      return NextResponse.json(SPEAKING_CONSENT_ERROR, { status: 400 });
    }

    const uploaded = await uploadLearningAudio(user.id, audio, "student-attempt");
    const analysis = await analyzeSpeakingAudio(uploaded.url);
    const attempt = await createSpeakingAttempt({
      userId: user.id,
      activityId,
      audioResponseUrl: uploaded.url,
      transcript,
      aiScore: analysis.score,
      aiFeedback: analysis.feedback,
      aiSuggestions: JSON.stringify(analysis.suggestions),
    });

    const currentProgress = await db.query.userActivityProgress.findFirst({
      where: (table) => and(eq(table.userId, user.id), eq(table.activityId, activityId)),
    });
    const existingCompletionEvent = await db.query.eventLogs.findFirst({
      where: (table) => and(
        eq(table.userId, user.id),
        eq(table.eventType, "activity_complete"),
        eq(table.details, JSON.stringify({ source: "activity", activityId })),
      ),
    });
    const shouldAwardCompletionXp = !existingCompletionEvent;
    if (currentProgress) {
      await db.update(userActivityProgress).set({
        audioResponseUrl: uploaded.url,
        score: null,
        teacherFeedback: null,
        teacherAudioFeedbackUrl: null,
        submittedAt: new Date(),
        status: "in_progress",
        completedAt: null,
      }).where(eq(userActivityProgress.id, currentProgress.id));
    } else {
      await db.insert(userActivityProgress).values({
        userId: user.id,
        activityId,
        audioResponseUrl: uploaded.url,
        score: null,
        teacherFeedback: null,
        teacherAudioFeedbackUrl: null,
        submittedAt: new Date(),
        status: "in_progress",
        completedAt: null,
      });
    }

    let pointsAwarded = 0;
    if (shouldAwardCompletionXp) {
      await awardCompletionXp(user.id, ACTIVITY_COMPLETION_XP);
      pointsAwarded = ACTIVITY_COMPLETION_XP;
      await checkAndAwardStreakBonus(user.id);
      await db.insert(eventLogs).values({
        userId: user.id,
        userEmail: user.email,
        eventType: "activity_complete",
        details: JSON.stringify({ source: "activity", activityId }),
      });
    }

    const awardedMedals = await awardEligibleMedals(user.id);

    return NextResponse.json({
      success: true,
      pointsAwarded,
      awardedMedals,
      attempt: await signedAttempt(attempt),
      comparison: null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof UploadValidationError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Error creating speaking attempt:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível salvar a gravação." }, { status: 500 });
  }
}

/**
 * Exclui uma gravação do próprio aluno: apaga o áudio do bucket privado e
 * o registro da tentativa. Se o progresso apontava para esse áudio, limpa
 * a referência (nota/feedback daquela gravação também saem). XP/medalha já
 * concedidos não são revogados.
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    const attemptId = Number(request.nextUrl.searchParams.get("attemptId"));
    if (!Number.isInteger(attemptId) || attemptId <= 0) {
      return NextResponse.json({ error: "attemptId inválido." }, { status: 400 });
    }
    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const user = auth.user;

    const attempt = await db.query.speakingAttempts.findFirst({
      where: and(eq(speakingAttempts.id, attemptId), eq(speakingAttempts.userId, user.id)),
    });
    if (!attempt) return NextResponse.json({ error: "Gravação não encontrada." }, { status: 404 });

    const audioPath = getLearningAudioObjectPath(attempt.audioResponseUrl);
    if (!audioPath.startsWith(`student-attempt/${user.id}/`)) {
      return NextResponse.json({ error: "Gravação incompatível com o proprietário." }, { status: 403 });
    }

    await deleteLearningAudio(attempt.audioResponseUrl);
    await db.delete(speakingAttempts)
      .where(and(eq(speakingAttempts.id, attemptId), eq(speakingAttempts.userId, user.id)));

    const progress = await db.query.userActivityProgress.findFirst({
      where: (table) => and(eq(table.userId, user.id), eq(table.activityId, attempt.activityId)),
    });
    if (progress?.audioResponseUrl === attempt.audioResponseUrl) {
      await db.update(userActivityProgress).set({
        audioResponseUrl: null,
        score: null,
        teacherFeedback: null,
        teacherAudioFeedbackUrl: null,
        submittedAt: null,
        status: "pending",
        completedAt: null,
      }).where(eq(userActivityProgress.id, progress.id));
    }

    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error deleting speaking attempt:", error);
    return NextResponse.json({ error: "Não foi possível excluir a gravação." }, { status: 500 });
  }
}

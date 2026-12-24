import { NextResponse } from "next/server";
import { and, eq, inArray, like } from "drizzle-orm";
import { getLessonById, getModuleById, getUserLessonProgress, updateLessonProgress, db } from "@/lib/db";
import { issueCertificateIfEligible } from "@/lib/certificate-service";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { awardLessonCompletionXp, checkAndAwardStreakBonus, LESSON_COMPLETION_XP } from "@/lib/gamification";
import { activities, courses, eventLogs, lessonProgress, lessons, modules, speakingAttempts, userActivityProgress, writingAttempts } from "@/drizzle/schema";
import { evaluateEvidence, parseEvidenceConfig } from "@/lib/esa";
import { requireApprovedUser } from "@/lib/admin-auth";
import { hasCourseProgressAccess } from "@/lib/course-access";
import { awardEligibleMedals } from "@/lib/medal-evaluate";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const lessonId = Number.parseInt(id, 10);
    const body = await request.json();
    const completed = Boolean(body.completed);
    if (!Number.isInteger(lessonId) || lessonId <= 0) {
      return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
    }
    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const user = auth.user;
    const userId = user.id;

    const lesson = await getLessonById(lessonId);
    if (!lesson) return NextResponse.json({ error: "Aula ou usuário não encontrado." }, { status: 404 });
    const lessonModuleForAccess = await getModuleById(lesson.moduleId);
    const course = lessonModuleForAccess
      ? await db.query.courses.findFirst({ where: eq(courses.id, lessonModuleForAccess.courseId) })
      : null;
    if (!(await hasCourseProgressAccess(user, course))) {
      return NextResponse.json({ error: "Matricule-se no curso para registrar progresso e certificado." }, { status: 403 });
    }

    // Fase 5: evidência mínima só trava quando configurada explicitamente
    // na aula (evidenceConfig.required). Padrão desligado: concluir e
    // certificado seguem como antes, sem decisão nova presumida (D-E1).
    if (completed) {
      const evidenceConfig = parseEvidenceConfig(lesson.evidenceConfig);
      if (evidenceConfig.required) {
        const lessonActivities = await db.query.activities.findMany({
          where: eq(activities.lessonId, lessonId),
          columns: { id: true, type: true },
        });
        const activityIds = lessonActivities.map((activity) => activity.id);
        const [speaking, writing, progressRows] = activityIds.length
          ? await Promise.all([
              db.query.speakingAttempts.findFirst({
                where: and(eq(speakingAttempts.userId, userId), inArray(speakingAttempts.activityId, activityIds)),
                columns: { id: true },
              }),
              db.query.writingAttempts.findFirst({
                where: and(
                  eq(writingAttempts.userId, userId),
                  inArray(writingAttempts.activityId, activityIds),
                  inArray(writingAttempts.status, ["submitted", "feedback", "rewrite_requested"]),
                ),
                columns: { id: true },
              }),
              db.query.userActivityProgress.findMany({
                where: and(eq(userActivityProgress.userId, userId), inArray(userActivityProgress.activityId, activityIds)),
                columns: { activityId: true, status: true },
              }),
            ])
          : [null, null, []];
        const typeById = new Map(lessonActivities.map((activity) => [activity.id, activity.type]));
        const completedTypes = new Set(
          progressRows.filter((row) => row.status === "completed").map((row) => typeById.get(row.activityId)),
        );
        const evidence = evaluateEvidence(evidenceConfig, {
          reflection: typeof body.reflection === "string" && body.reflection.trim().length >= 3,
          speaking: Boolean(speaking),
          writing: Boolean(writing),
          listening: completedTypes.has("listening"),
          quiz: completedTypes.has("quiz"),
        });
        if (!evidence.canComplete) {
          return NextResponse.json(
            {
              error: `Para concluir esta aula, ainda falta evidência: ${evidence.missing.join(", ")}.`,
              missingEvidence: evidence.missing,
            },
            { status: 409 },
          );
        }
      }
    }

    const previousProgress = await getUserLessonProgress(userId, lessonId);
    const existingCompletionEvent = completed
      ? await db.query.eventLogs.findFirst({
        where: and(
          eq(eventLogs.userId, userId),
          eq(eventLogs.eventType, "activity_complete"),
          like(eventLogs.details, `%\"lessonId\":${lessonId}%`),
        ),
      })
      : null;

    await updateLessonProgress(userId, lessonId, completed ? 1 : 0);

    let pointsAwarded = 0;
    if (completed && previousProgress?.completed !== 1 && !existingCompletionEvent) {
      await awardLessonCompletionXp(userId);
      pointsAwarded = LESSON_COMPLETION_XP;
      await checkAndAwardStreakBonus(userId);
      await db.insert(eventLogs).values({
        userId,
        userEmail: user.email ?? null,
        eventType: "activity_complete",
        details: JSON.stringify({ source: "lesson", lessonId }),
      });
    }

    let certificate = null;
    if (completed) {
      const lessonModule = lessonModuleForAccess;
      if (lessonModule) {
        const result = await issueCertificateIfEligible(userId, lessonModule.courseId);
        certificate = result.certificate;
      }
    }
    // O registro bruto carrega o caminho de objeto do bucket privado em
    // certificateUrl — nunca expor esse valor ao cliente. Devolver só o
    // necessário: id, código e a rota de download autorizada.
    const safeCertificate = certificate
      ? {
          id: certificate.id,
          certificateCode: certificate.certificateCode,
          downloadUrl: `/api/certificates/${certificate.id}/download`,
        }
      : null;
    // Avaliador central depois do certificado: metade/curso concluído e
    // conquista certificada entram na mesma celebração.
    const awardedMedals = completed ? await awardEligibleMedals(userId) : [];
    return NextResponse.json({ success: true, completed, certificate: safeCertificate, pointsAwarded, awardedMedals });
  } catch (error) {
    console.error("Error updating lesson progress:", error);
    return NextResponse.json({ error: "Não foi possível atualizar o progresso da aula." }, { status: 500 });
  }
}

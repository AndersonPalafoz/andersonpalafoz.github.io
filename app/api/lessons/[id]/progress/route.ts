import { NextResponse } from "next/server";
import { and, eq, inArray, like } from "drizzle-orm";
import { getLessonById, getModuleById, getUserLessonProgress, updateLessonProgress, db } from "@/lib/db";
import { issueCertificateIfEligible } from "@/lib/certificate-service";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { awardLessonCompletionXp, checkAndAwardStreakBonus, LESSON_COMPLETION_XP } from "@/lib/gamification";
import { activities, courses, enrollments, eventLogs, lessonProgress, lessons, lessonNotes, materials, modules, speakingAttempts, userActivityProgress, writingAttempts } from "@/drizzle/schema";
import { evaluateEvidence, parseEvidenceConfig } from "@/lib/esa";
import { requireApprovedUser } from "@/lib/admin-auth";
import { hasCourseProgressAccess } from "@/lib/course-access";
import { awardEligibleMedals } from "@/lib/medal-evaluate";
import { assessLessonContent } from "@/lib/lesson-content";
import { normalizeLessonText, reflectionCountsAsEvidence } from "@/lib/lesson-text";
import { courseTrackPercent, enrollmentSyncDecision, runIsolated } from "@/lib/lesson-completion";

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
    // Reflexão e anotação: preenchidas são aceitas e persistidas; vazias
    // são opcionais e nunca travam. Só acima do limite rejeita, claro.
    const reflection = normalizeLessonText(body.reflection, "A reflexão");
    if (!reflection.ok) return NextResponse.json({ error: reflection.error }, { status: 400 });
    const note = normalizeLessonText(body.note, "A anotação");
    if (!note.ok) return NextResponse.json({ error: note.error }, { status: 400 });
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
      // Aula-casca (sem vídeo/texto/atividades/materiais) não conclui:
      // progresso, XP, medalha e certificado exigem conteúdo publicado.
      // Desmarcar continua permitido para limpar conclusão antiga.
      const [linkedActivities, linkedMaterials] = await Promise.all([
        db.query.activities.findMany({ where: eq(activities.lessonId, lessonId), columns: { id: true, type: true, esaStage: true } }),
        db.query.materials.findMany({ where: eq(materials.lessonId, lessonId), columns: { id: true, deletedAt: true } }),
      ]);
      const content = assessLessonContent({
        title: lesson.title,
        description: lesson.description,
        content: lesson.content,
        videoUrl: lesson.videoUrl,
        audioUrl: lesson.audioUrl,
        activities: linkedActivities,
        materialCount: linkedMaterials.filter((material) => !material.deletedAt).length,
        courseAudioUrl: course?.audioUrl,
      });
      if (content.isEmpty) {
        return NextResponse.json(
          { error: "Esta aula ainda está sendo preparada pelo professor e não pode ser concluída.", lessonEmpty: true },
          { status: 409 },
        );
      }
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
          reflection: reflectionCountsAsEvidence(reflection.text),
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

    // Persistência primeiro: a partir daqui a conclusão está gravada e
    // nenhum efeito colateral (XP, certificado, medalhas, matrícula)
    // pode transformar a resposta em erro — era a conclusão
    // intermitente: erro na tela com a aula já concluída no banco.
    await updateLessonProgress(userId, lessonId, completed ? 1 : 0);
    const persisted = await runIsolated("conferir persistência", () =>
      getUserLessonProgress(userId, lessonId),
    );
    const persistedCompleted = persisted.ok
      ? persisted.value?.completed === 1
      : completed;

    // Daqui em diante nada derruba a conclusão já gravada: reflexão,
    // anotação, XP, certificado, medalhas e matrícula são efeitos
    // isolados. Falha vira pendingSideEffects (registrada), nunca erro
    // para o aluno — era a conclusão intermitente e o falso "só vazio
    // é aceito" (preenchido na 1ª tentativa, vazio no retry).
    const pendingSideEffects: string[] = [];

    let reflectionSaved = false;
    if (completed && reflection.filled) {
      const saved = await runIsolated("reflection", async () => {
        await db.insert(eventLogs).values({
          userId,
          userEmail: user.email ?? null,
          // Enum existente (sem migração): a origem distingue a reflexão.
          eventType: "material_submission",
          details: JSON.stringify({ source: "lesson_reflection", lessonId, reflection: reflection.text }),
        });
      });
      if (saved.ok) reflectionSaved = true;
      else pendingSideEffects.push("reflection");
    }

    let pointsAwarded = 0;
    if (completed && previousProgress?.completed !== 1 && !existingCompletionEvent) {
      const xp = await runIsolated("xp/streak/evento", async () => {
        await awardLessonCompletionXp(userId);
        await checkAndAwardStreakBonus(userId);
        await db.insert(eventLogs).values({
          userId,
          userEmail: user.email ?? null,
          eventType: "activity_complete",
          details: JSON.stringify({ source: "lesson", lessonId }),
        });
      });
      if (xp.ok) pointsAwarded = LESSON_COMPLETION_XP;
      else pendingSideEffects.push("xp");
    }

    // Matrícula acompanha a trilha real (ex.: 1/12 = 8%): relatórios,
    // compras e avaliação do curso leem enrollments.progress/status,
    // que nunca eram atualizados ao concluir aula.
    let courseProgress: { completedLessons: number; totalLessons: number; percent: number } | null = null;
    const courseId = lessonModuleForAccess?.courseId;
    if (courseId) {
      const sync = await runIsolated("sincronizar matrícula", async () => {
        const track = await db
          .select({ lessonId: lessons.id, completed: lessonProgress.completed })
          .from(lessons)
          .innerJoin(modules, eq(lessons.moduleId, modules.id))
          .leftJoin(
            lessonProgress,
            and(eq(lessonProgress.lessonId, lessons.id), eq(lessonProgress.userId, userId)),
          )
          .where(eq(modules.courseId, courseId));
        const totalLessons = track.length;
        const completedLessons = track.filter((row) => row.completed === 1).length;
        const percent = courseTrackPercent(completedLessons, totalLessons);
        const enrollment = await db.query.enrollments.findFirst({
          where: and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)),
          columns: { id: true, status: true, completedAt: true },
        });
        if (enrollment && enrollment.status !== "cancelled") {
          const decision = enrollmentSyncDecision({
            percent,
            currentStatus: enrollment.status,
            currentCompletedAt: enrollment.completedAt,
          });
          await db
            .update(enrollments)
            .set(decision)
            .where(eq(enrollments.id, enrollment.id));
        }
        return { completedLessons, totalLessons, percent };
      });
      if (sync.ok) courseProgress = sync.value;
      else pendingSideEffects.push("matricula");
    }

    let noteSaved = false;
    if (note.filled) {
      const saved = await runIsolated("note", async () => {
        const existingNote = await db.query.lessonNotes.findFirst({
          where: and(eq(lessonNotes.userId, userId), eq(lessonNotes.lessonId, lessonId)),
        });
        if (existingNote?.deletedByAdminAt) return;
        await db.insert(lessonNotes)
          .values({ userId, lessonId, note: note.text })
          .onConflictDoUpdate({ target: [lessonNotes.userId, lessonNotes.lessonId], set: { note: note.text, updatedAt: new Date() } });
      });
      if (saved.ok) noteSaved = true;
      else pendingSideEffects.push("note");
    }

    let certificate = null;
    if (completed && courseId) {
      const cert = await runIsolated("certificado", () =>
        issueCertificateIfEligible(userId, courseId),
      );
      if (cert.ok) certificate = cert.value.certificate;
      else pendingSideEffects.push("certificado");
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
    // conquista certificada entram na mesma celebração. Medalha que
    // falha aqui é concedida retroativamente na galeria do perfil.
    let awardedMedals: string[] = [];
    if (completed) {
      const medals = await runIsolated("medalhas", () => awardEligibleMedals(userId));
      if (medals.ok) awardedMedals = medals.value;
      else pendingSideEffects.push("medalhas");
    }
    return NextResponse.json({
      success: true,
      completed: persistedCompleted,
      certificate: safeCertificate,
      pointsAwarded,
      awardedMedals,
      reflectionSaved,
      noteSaved,
      courseProgress,
      ...(pendingSideEffects.length ? { pendingSideEffects } : {}),
    });
  } catch (error) {
    console.error("Error updating lesson progress:", error);
    return NextResponse.json({ error: "Não foi possível atualizar o progresso da aula." }, { status: 500 });
  }
}

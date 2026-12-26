import { isAdminRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { speakingAttempts, users, lessonProgress, userActivityProgress, courseOfferStudents } from "@/drizzle/schema";
import { createSignedLearningAudioUrl, getLearningAudioObjectPath, uploadLearningAudio } from "@/lib/learning-storage";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { speakingAccessScope } from "@/lib/speaking-access";

async function signProgressAudio(value: string | null, kind: "student-attempt" | "teacher-feedback", ownerId?: number) {
  if (!value) return null;
  const path = getLearningAudioObjectPath(value);
  const prefix = ownerId ? `${kind}/${ownerId}/` : `${kind}/`;
  if (!path.startsWith(prefix)) throw new Error("Referência de áudio incompatível.");
  return createSignedLearningAudioUrl(path);
}
import { UploadValidationError } from "@/lib/upload-content";
import { buildPedagogicalInterventions } from "@/lib/pedagogical-interventions";
import { isTechnicalLearnerIdentity } from "@/lib/technical-identities";
import { and, eq, exists, inArray } from "drizzle-orm";
import { resolveAcademicContext } from "@/lib/academic-context";
import { canAccessAcademicContext } from "@/lib/academic-context";
import type { AdminAuthSession } from "@/lib/admin-auth";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { readLimitedFormData, readLimitedJsonObject } from "@/lib/api-body";
import { SPEAKING_AUDIO_MAX_BYTES } from "@/lib/learning-storage";

export async function GET(request: NextRequest) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = new URL(request.url).searchParams;
    const contextInput = { offerId: searchParams.get("offerId"), classId: searchParams.get("classId") };
    const hasContext = Boolean(contextInput.offerId || contextInput.classId);
    const context = hasContext ? await resolveAcademicContext(contextInput) : null;
    if (hasContext && !context) return NextResponse.json({ error: "Oferta ou turma não encontrada." }, { status: 404 });
    if (context && !(await canAccessAcademicContext(session as AdminAuthSession, context, "read"))) {
      return NextResponse.json({ error: "Você não tem acesso a este contexto acadêmico." }, { status: 403 });
    }

    const teacherEmail = session.user.email;
    let assignedStudents: any[] = [];
    const contextualStudentIds = context?.offerId
      ? (await db.query.courseOfferStudents.findMany({ where: eq(courseOfferStudents.offerId, context.offerId) }))
        .map((student) => student.userId)
        .filter((id): id is number => Number.isInteger(id))
      : null;
    if (contextualStudentIds && contextualStudentIds.length === 0) {
      return NextResponse.json({ students: [], lessonProgress: [], activityProgress: [], speakingAttempts: [], interventions: [], context });
    }
    if (session.user.role === "admin" || session.user.role === "super_admin") {
      assignedStudents = await db.query.users.findMany({
        where: contextualStudentIds ? inArray(users.id, contextualStudentIds) : eq(users.role, "user"),
      });
    } else if (teacherEmail) {
      const teacher = await db.query.users.findFirst({
        where: eq(users.email, teacherEmail),
      });
      if (teacher) {
        assignedStudents = await db.query.users.findMany({
          where: contextualStudentIds ? inArray(users.id, contextualStudentIds) : eq(users.teacherId, teacher.id),
        });
      }
    }

    assignedStudents = assignedStudents.filter(
      student => !isTechnicalLearnerIdentity(student)
    );
    const studentIds = assignedStudents.map(s => s.id);

    const allLessonProgress = studentIds.length > 0 && isAdminRole(session.user.role) ? await db.query.lessonProgress.findMany({
      where: inArray(lessonProgress.userId, studentIds),
    }) : [];

    const allActivityProgress = studentIds.length > 0 ? await db.query.userActivityProgress.findMany({
      where: and(inArray(userActivityProgress.userId, studentIds), speakingAccessScope(session.user.id, session.user.role === "admin" || session.user.role === "super_admin")),
      with: {
        activity: true,
      },
    }) : [];
    const allSpeakingAttempts = studentIds.length > 0 ? await db.query.speakingAttempts.findMany({
      where: inArray(speakingAttempts.userId, studentIds),
      orderBy: (table, { desc }) => desc(table.attemptNumber),
    }) : [];

    const authorizedPairs = new Set(allActivityProgress.map((progress) => `${progress.userId}:${progress.activityId}`));
    const authorizedAttempts = allSpeakingAttempts.filter((attempt) => authorizedPairs.has(`${attempt.userId}:${attempt.activityId}`));
    const signedProgress = await Promise.all(allActivityProgress.map(async (progress) => ({
      ...progress,
      audioResponseUrl: await signProgressAudio(progress.audioResponseUrl, "student-attempt", progress.userId),
      teacherAudioFeedbackUrl: await signProgressAudio(progress.teacherAudioFeedbackUrl, "teacher-feedback"),
    })));
    const signedAttempts = await Promise.all(authorizedAttempts.map(async (attempt) => ({
      ...attempt,
      audioResponseUrl: await signProgressAudio(attempt.audioResponseUrl, "student-attempt", attempt.userId),
      teacherAudioFeedbackUrl: await signProgressAudio(attempt.teacherAudioFeedbackUrl, "teacher-feedback"),
    })));
    return NextResponse.json({
      students: assignedStudents.map(({ id, name, email, avatarUrl, lastSignedIn }) => ({ id, name, email, avatarUrl, lastSignedIn })),
      lessonProgress: allLessonProgress,
      activityProgress: signedProgress,
      speakingAttempts: signedAttempts,
      interventions: buildPedagogicalInterventions({
        students: assignedStudents,
        activityProgress: allActivityProgress,
        speakingAttempts: authorizedAttempts,
      }),
      context: context ? { kind: context.kind, offerId: context.offerId, classId: context.classId, courseId: context.courseId } : null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error fetching progress/speaking:", error);
    return NextResponse.json({ error: "Failed to fetch progress" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!(await allowLimitedRequest("speaking-feedback-user", String(session.user.id), 30))) return NextResponse.json({ error: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." }, { status: 429 });

    const isMultipart = request.headers.get("content-type")?.includes("multipart/form-data");
    let body: FormData | Record<string, unknown>;
    if (isMultipart) {
      const parsedForm = await readLimitedFormData(request, SPEAKING_AUDIO_MAX_BYTES + 512 * 1024);
      if (!parsedForm.ok) return NextResponse.json({ error: parsedForm.error }, { status: parsedForm.status });
      body = parsedForm.formData;
    } else {
      const parsedJson = await readLimitedJsonObject(request, 16 * 1024);
      if (!parsedJson.ok) return NextResponse.json({ error: parsedJson.error }, { status: parsedJson.status });
      body = parsedJson.value;
    }
    const getValue = (key: string) => body instanceof FormData ? body.get(key) : body[key];
    const activityProgressId = Number(getValue("activityProgressId"));
    const contextInput = { offerId: getValue("offerId") as string | number | null | undefined, classId: getValue("classId") as string | number | null | undefined };
    const hasContext = Boolean(contextInput.offerId || contextInput.classId);
    const teacherFeedback = String(getValue("teacherFeedback") || "").trim();
    const scoreValue = getValue("score");
    const attemptIdValue = getValue("attemptId");
    const teacherAudio = getValue("teacherAudio");
    const requestRevision = ["true", "1", "on"].includes(String(getValue("requestRevision") || "").toLowerCase());

    if (!activityProgressId) {
      return NextResponse.json({ error: "activityProgressId é obrigatório" }, { status: 400 });
    }

    const scope = speakingAccessScope(session.user.id, session.user.role === "admin" || session.user.role === "super_admin");
    const existingProgress = await db.query.userActivityProgress.findFirst({
      where: and(eq(userActivityProgress.id, activityProgressId), scope),
    });
    if (!existingProgress) return NextResponse.json({ error: "Submissão não encontrada." }, { status: 404 });

    const context = hasContext ? await resolveAcademicContext(contextInput) : null;
    if (hasContext && !context) return NextResponse.json({ error: "Oferta ou turma não encontrada." }, { status: 404 });
    if (context && !(await canAccessAcademicContext(session as AdminAuthSession, context, "manage"))) {
      return NextResponse.json({ error: "Você não tem permissão para avaliar neste contexto acadêmico." }, { status: 403 });
    }
    if (context?.offerId) {
      const enrollment = await db.query.courseOfferStudents.findFirst({
        where: and(eq(courseOfferStudents.offerId, context.offerId), eq(courseOfferStudents.userId, existingProgress.userId)),
      });
      if (!enrollment) return NextResponse.json({ error: "O aluno não está matriculado nesta oferta." }, { status: 403 });
    }

    const teacher = session.user.email ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) }) : null;
    let teacherAudioFeedbackUrl: string | undefined;
    if (teacherAudio instanceof File) {
      teacherAudioFeedbackUrl = (await uploadLearningAudio(teacher?.id || 0, teacherAudio, "teacher-feedback")).url;
    }

    const targetAttempt = attemptIdValue ? await db.query.speakingAttempts.findFirst({
      where: and(eq(speakingAttempts.id, Number(attemptIdValue)), eq(speakingAttempts.userId, existingProgress.userId), eq(speakingAttempts.activityId, existingProgress.activityId)),
    }) : null;
    // Nota é opcional: omitida/vazia salva feedback sem nota (null).
    // Nota vazia nunca vira 0 nem 100, e não reaproveita nota antiga.
    const parsedScore = scoreValue !== undefined && scoreValue !== null && String(scoreValue) !== "" ? Number(scoreValue) : null;
    const finalScore = parsedScore;
    if (finalScore !== null && (!Number.isFinite(finalScore) || finalScore < 0 || finalScore > 100)) return NextResponse.json({ error: "Informe uma nota entre 0 e 100, ou deixe a nota em branco." }, { status: 400 });
    if (requestRevision && teacherFeedback.length < 12) {
      return NextResponse.json({ error: "Explique em pelo menos 12 caracteres o que o estudante deve revisar antes de reenviar." }, { status: 400 });
    }
    const feedbackToSave = teacherFeedback;
    const progressUpdate = {
      teacherFeedback: feedbackToSave,
      score: finalScore,
      status: requestRevision ? "in_progress" as const : "completed" as const,
      completedAt: requestRevision ? null : new Date(),
      ...(teacherAudioFeedbackUrl ? { teacherAudioFeedbackUrl } : {}),
    };

    const updated = await db
      .update(userActivityProgress)
      .set(progressUpdate)
      .where(and(eq(userActivityProgress.id, activityProgressId), scope))
      .returning();

    if (!updated.length) return NextResponse.json({ error: "Submissão não encontrada." }, { status: 404 });

    if (targetAttempt) {
      await db.update(speakingAttempts).set({
        teacherFeedback: feedbackToSave,
        ...(teacherAudioFeedbackUrl ? { teacherAudioFeedbackUrl } : {}),
      }).where(and(
        eq(speakingAttempts.id, targetAttempt.id),
        exists(db.select({ id: userActivityProgress.id }).from(userActivityProgress).where(and(
          eq(userActivityProgress.id, activityProgressId),
          eq(userActivityProgress.userId, speakingAttempts.userId),
          eq(userActivityProgress.activityId, speakingAttempts.activityId),
          scope,
        ))),
      ));
    }

    return NextResponse.json({ success: true, revisionRequested: requestRevision, context: context ? { kind: context.kind, offerId: context.offerId, classId: context.classId, courseId: context.courseId } : null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof UploadValidationError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Error updating feedback:", error);
    return NextResponse.json({ error: "Failed to update feedback" }, { status: 500 });
  }
}

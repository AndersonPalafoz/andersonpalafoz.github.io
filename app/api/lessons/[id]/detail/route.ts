import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { db, getLessonById, getModuleById, getCourseById } from "@/lib/db";
import { getLessonBody, getLessonPedagogy } from "@/lib/lesson-pedagogy";
import { stripReadingAnswersFromMetadata } from "@/lib/reading";
import { activities, coursePurchases as schemaCoursePurchases, enrollments as schemaEnrollments, lessons, materials, lessonProgress, modules, userActivityProgress, users } from "@/drizzle/schema";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { createSignedLearningAudioUrl, getLearningAudioObjectPath } from "@/lib/learning-storage";
import { createSignedCourseMediaUrl, parseCourseMediaRef } from "@/lib/course-media-storage";
import { getTeacherManagedCourseIds, hasCourseContentAccess, hasCourseEnrollmentAccess, isCourseFree } from "@/lib/course-access";
import { isAdminRole, isSuperAdminRole } from "@/lib/role-capabilities";
import { effectiveAudience, sanitizeForStudent } from "@/lib/course-layers";
import { stripListeningSecretsFromMetadata } from "@/lib/listening-task";
import { previewStudentUser } from "@/lib/role-preview-server";
import { activityVisibleToStudent } from "@/lib/task-metadata";
import { isPendingHumanReplacement } from "@/lib/midia-humana";

// Áudio inválido/expirado degrada para null: nunca derruba a aula inteira
// (progresso, ESA, materiais e atividades continuam carregando).
async function signedLessonAudio(value: string | null | undefined) {
  if (!value) return value;
  try {
    if (value.startsWith("learning-audio/") || value.includes("/storage/v1/object/public/learning-audio/")) {
      const path = getLearningAudioObjectPath(value);
      if (!path.startsWith("teacher-listening/")) return null;
      return await createSignedLearningAudioUrl(path);
    }
    return value;
  } catch { return null; }
}

// Mídia de curso (bucket privado course-media): assina só depois das
// checagens de acesso desta rota. Referência inválida/erro degrada para
// null sem derrubar a aula, igual ao áudio de listening.
async function signedCourseMedia(value: string | null | undefined) {
  if (!value) return value;
  if (!parseCourseMediaRef(value)) return value;
  try {
    return await createSignedCourseMediaUrl(value, 3600);
  } catch { return null; }
}

async function signedFeedback(value: string | null) {
  if (!value) return null;
  try {
    const path = getLearningAudioObjectPath(value);
    if (!path.startsWith("teacher-feedback/")) return null;
    return await createSignedLearningAudioUrl(path);
  } catch { return null; }
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    const lessonId = Number((await params).id);
    if (!Number.isInteger(lessonId) || lessonId <= 0) return NextResponse.json({ error: "ID de aula inválido." }, { status: 400 });

    // Conta desativada ou não aprovada não conta como autenticada para
    // acesso a conteúdo.
    const user = session?.user?.email
      ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) })
      : null;
    const foundActiveUser = user && !user.deletedAt && user.approvalStatus === "approved" && !user.mustChangePassword ? user : null;
    // "Ver como aluno": acesso e camada de materiais pelas regras de aluno.
    const activeUser = await previewStudentUser(foundActiveUser);

    const lesson = await getLessonById(lessonId);
    if (!lesson) return NextResponse.json({ error: "Aula não encontrada." }, { status: 404 });

    const lessonModule = await getModuleById(lesson.moduleId);
    const course = lessonModule ? await getCourseById(lessonModule.courseId) : null;
    // Curso excluído/inexistente nunca libera a aula (getCourseById filtra
    // deletedAt; sem esta barreira o conteúdo integral vazava por ID).
    if (!lessonModule || !course) return NextResponse.json({ error: "Aula não encontrada." }, { status: 404 });

    const isExternalCourse = course?.courseType === 4;
    // N6: professor NÃO é privilegiado por papel, nem em curso externo.
    // Só admin ou professor com vínculo explícito de gestão neste curso
    // (dono/atribuído de oferta) lê a aula fora das regras de aluno.
    const isAdminUser = activeUser?.role === "admin" || isSuperAdminRole(activeUser?.role);
    const managesCourse = Boolean(activeUser && (isAdminUser ||
      (activeUser.role === "professor" && (await getTeacherManagedCourseIds(activeUser.id)).includes(course.id))));
    let hasExternalCourseAccess = !isExternalCourse || managesCourse;

    if (isExternalCourse && !hasExternalCourseAccess && activeUser) {
      hasExternalCourseAccess = await hasCourseEnrollmentAccess(
        { id: activeUser.id, role: activeUser.role, approvalStatus: activeUser.approvalStatus, deletedAt: activeUser.deletedAt },
        course,
      );
    }

    if (isExternalCourse && !hasExternalCourseAccess) {
      return NextResponse.json({ error: "Este curso externo exige autorização." }, { status: 403 });
    }

    // Conteúdo integral de curso pago (não externo) exige autenticação +
    // matrícula/autorização válida, verificadas no servidor. Curso
    // gratuito/público continua público. A prévia (títulos, duração,
    // ordem) segue pública na rota de aulas do módulo.
    if (!isExternalCourse && !(await hasCourseContentAccess(
      activeUser ? { id: activeUser.id, role: activeUser.role, approvalStatus: activeUser.approvalStatus, deletedAt: activeUser.deletedAt } : null,
      course
    ))) {
      return NextResponse.json({ error: "Este curso é pago. Faça login e conclua a matrícula para acessar o conteúdo integral da aula." }, { status: 403 });
    }

    const lessonMaterials = await db.query.materials.findMany({
      where: and(eq(materials.lessonId, lessonId), isNull(materials.deletedAt)),
    });

    const courseModules = lessonModule
      ? await db.select({ id: modules.id, order: modules.order }).from(modules).where(eq(modules.courseId, lessonModule.courseId)).orderBy(asc(modules.order), asc(modules.id))
      : [];
    const courseLessons = courseModules.length
      ? await db.select({ id: lessons.id, title: lessons.title, moduleId: lessons.moduleId, order: lessons.order }).from(lessons).where(inArray(lessons.moduleId, courseModules.map((item) => item.id)))
      : [];
    const moduleOrder = new Map(courseModules.map((item, index) => [item.id, index]));
    const orderedLessons = [...courseLessons].sort((a, b) =>
      (moduleOrder.get(a.moduleId) ?? 0) - (moduleOrder.get(b.moduleId) ?? 0) || a.order - b.order || a.id - b.id,
    );
    const lessonIndex = orderedLessons.findIndex((item) => item.id === lessonId);
    const navigation = {
      previous: lessonIndex > 0 ? orderedLessons[lessonIndex - 1] : null,
      next: lessonIndex >= 0 && lessonIndex < orderedLessons.length - 1 ? orderedLessons[lessonIndex + 1] : null,
    };

    const allCourseActivities = await db.query.activities.findMany({
      where: eq(activities.courseId, lessonModule?.courseId || 0),
    });
    // Fase 5: vínculo explícito activities.lessonId manda; metadata.lessonId
    // é só leitura legada até o backfill da migração aditiva. Quando o curso
    // já usa vínculo explícito, atividade sem vínculo não se repete na
    // primeira aula (fim da gambiarra); curso totalmente legado mantém o
    // comportamento antigo para não esconder atividade existente.
    const activityLessonId = (activity: (typeof allCourseActivities)[number]) =>
      activity.lessonId ?? (activity.metadata as { lessonId?: number } | null)?.lessonId ?? null;
    const taggedActivities = allCourseActivities.filter(
      (activity) => activityLessonId(activity) === lessonId,
    );
    const courseUsesExplicitLink = allCourseActivities.some(
      (activity) => activityLessonId(activity) !== null,
    );
    const visibleCourseActivities = allCourseActivities.filter((activity) =>
      activeUser && activeUser.role !== "user"
        ? true
        : activeUser
          ? activityVisibleToStudent(activity.metadata, activeUser.id)
          : activityVisibleToStudent(activity.metadata, -1),
    );
    const visibleTaggedActivities = taggedActivities.filter((activity) => visibleCourseActivities.includes(activity));
    const lessonActivities = visibleTaggedActivities.length > 0
      ? visibleTaggedActivities
      : !courseUsesExplicitLink && lessonIndex === 0
        ? visibleCourseActivities.filter((activity) => activityLessonId(activity) === null)
        : [];

    const progressRecord = activeUser
      ? await db.query.lessonProgress.findFirst({
          where: and(eq(lessonProgress.userId, activeUser.id), eq(lessonProgress.lessonId, lessonId)),
        })
      : null;

    const lessonActivityIds = lessonActivities.map((activity) => activity.id);
    const activityProgress = activeUser && lessonActivityIds.length
      ? await db.query.userActivityProgress.findMany({
          where: and(
            eq(userActivityProgress.userId, activeUser.id),
            inArray(userActivityProgress.activityId, lessonActivityIds),
          ),
        })
      : [];

    // Áudio/vídeo sintético aguardando gravação humana (Ana/Carlos da
    // Gramática A2, decisão de Anderson em 26/12/2026): fora da visão do
    // aluno até o arquivo humano substituir o mesmo objectPath. Admin
    // continua vendo para comparar e substituir. O TTS do aparelho não
    // entra no lugar: seria trocar uma voz sintética por outra.
    const pendingHumanAudio = isPendingHumanReplacement(lesson.audioUrl);
    const pendingHumanVideo = isPendingHumanReplacement(lesson.videoUrl);
    const hidePendingHuman = !isAdminUser;

    return NextResponse.json({
      lesson: { ...lesson, audioUrl: pendingHumanAudio && hidePendingHuman ? null : parseCourseMediaRef(lesson.audioUrl) ? await signedCourseMedia(lesson.audioUrl) : await signedLessonAudio(lesson.audioUrl), videoUrl: pendingHumanVideo && hidePendingHuman ? null : await signedCourseMedia(lesson.videoUrl), content: getLessonBody(lesson.content), pedagogy: getLessonPedagogy(lesson.content) },
      module: lessonModule,
      course: {
        id: course.id, title: course.title, description: course.description,
        level: course.level, category: course.category, instructor: course.instructor,
        modality: course.modality, isFree: isCourseFree(course), price: course.price,
        imageUrl: course.imageUrl, courseType: course.courseType,
        audioUrl: await signedLessonAudio(course.audioUrl),
      },
      // Camadas: aluno nunca recebe material do professor (gabarito etc.)
      // nem campo interno; admin e professor autor veem a camada deles.
      materials: lessonMaterials
        .filter((material) =>
          effectiveAudience(material) === "aluno" ||
          isAdminRole(activeUser?.role) ||
          (activeUser?.role === "professor" && (material.instructorId === activeUser.id || managesCourse)),
        )
        .map(({ fileUrl: _fileUrl, ...material }) =>
          isAdminRole(activeUser?.role) || (activeUser?.role === "professor" && managesCourse)
            ? material
            : sanitizeForStudent(material as unknown as Record<string, unknown>),
        ),
      // Gabarito/transcrição do Listening nunca vão ao aluno antes de
      // responder. O texto da voz do computador só vai quando não há
      // áudio gravado (senão ele entregaria a transcrição).
      activities: lessonActivities.map((activity) => ({
        ...activity,
        metadata: stripReadingAnswersFromMetadata(
          stripListeningSecretsFromMetadata(
            activity.metadata as Record<string, unknown> | null,
            { exposeTtsText: !lesson.audioUrl && !course.audioUrl && !pendingHumanAudio },
          ),
        ),
      })),
      navigation,
      completed: progressRecord?.completed === 1,
      activityProgress: await Promise.all(activityProgress.map(async (progress) => ({ ...progress, audioResponseUrl: null, teacherAudioFeedbackUrl: await signedFeedback(progress.teacherAudioFeedbackUrl) }))),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error loading lesson detail:", error);
    return NextResponse.json({ error: "Não foi possível carregar os dados da aula." }, { status: 500 });
  }
}

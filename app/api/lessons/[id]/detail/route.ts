import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { db, getLessonById, getModuleById, getCourseById } from "@/lib/db";
import { getLessonBody, getLessonPedagogy } from "@/lib/lesson-pedagogy";
import { activities, coursePurchases as schemaCoursePurchases, enrollments as schemaEnrollments, materials, lessonProgress, userActivityProgress, users } from "@/drizzle/schema";
import { and, eq } from "drizzle-orm";
import { createSignedLearningAudioUrl, getLearningAudioObjectPath } from "@/lib/learning-storage";
import { hasCourseContentAccess } from "@/lib/course-access";
import { isSuperAdminRole } from "@/lib/role-capabilities";

async function signedLessonAudio(value: string | null | undefined) {
  if (!value) return value;
  if (value.startsWith("learning-audio/") || value.includes("/storage/v1/object/public/learning-audio/")) {
    const path = getLearningAudioObjectPath(value);
    if (!path.startsWith("teacher-listening/")) throw new Error("Áudio de aula inválido.");
    return createSignedLearningAudioUrl(path);
  }
  return value;
}

async function signedFeedback(value: string | null) {
  if (!value) return null;
  const path = getLearningAudioObjectPath(value);
  if (!path.startsWith("teacher-feedback/")) throw new Error("Áudio de feedback inválido.");
  return createSignedLearningAudioUrl(path);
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
    const activeUser = user && !user.deletedAt && user.approvalStatus === "approved" ? user : null;

    const lesson = await getLessonById(lessonId);
    if (!lesson) return NextResponse.json({ error: "Aula não encontrada." }, { status: 404 });

    const lessonModule = await getModuleById(lesson.moduleId);
    const course = lessonModule ? await getCourseById(lessonModule.courseId) : null;

    const isExternalCourse = course?.courseType === 4;
    // Papel privilegiado vem do papel no banco (resolvido no JWT), nunca
    // da comparação de e-mail.
    const isPrivilegedUser = activeUser?.role === "admin" || isSuperAdminRole(activeUser?.role) || activeUser?.role === "professor";
    let hasExternalCourseAccess = !isExternalCourse || isPrivilegedUser;

    if (isExternalCourse && !hasExternalCourseAccess && activeUser) {
      const [enrollment, purchase] = await Promise.all([
        db.query.enrollments.findFirst({
          where: and(eq(schemaEnrollments.userId, activeUser.id), eq(schemaEnrollments.courseId, course.id)),
        }),
        db.query.coursePurchases.findFirst({
          where: and(eq(schemaCoursePurchases.userId, activeUser.id), eq(schemaCoursePurchases.courseId, course.id)),
        }),
      ]);
      hasExternalCourseAccess = Boolean(enrollment || purchase);
    }

    if (isExternalCourse && !hasExternalCourseAccess) {
      return NextResponse.json({ error: "Este curso externo exige autorização." }, { status: 403 });
    }

    // Conteúdo integral de curso pago (não externo) exige autenticação +
    // matrícula/autorização válida, verificadas no servidor. Curso
    // gratuito/público continua público. A prévia (títulos, duração,
    // ordem) segue pública na rota de aulas do módulo.
    if (!isExternalCourse && course && !(await hasCourseContentAccess(
      activeUser ? { id: activeUser.id, role: activeUser.role } : null,
      course
    ))) {
      return NextResponse.json({ error: "Este curso é pago. Faça login e conclua a matrícula para acessar o conteúdo integral da aula." }, { status: 403 });
    }

    const lessonMaterials = await db.query.materials.findMany({
      where: eq(materials.lessonId, lessonId),
    });

    const lessonActivities = await db.query.activities.findMany({
      where: eq(activities.courseId, lessonModule?.courseId || 0),
    });

    const progressRecord = activeUser
      ? await db.query.lessonProgress.findFirst({
          where: and(eq(lessonProgress.userId, activeUser.id), eq(lessonProgress.lessonId, lessonId)),
        })
      : null;

    const activityProgress = activeUser
      ? await db.query.userActivityProgress.findMany({
          where: eq(userActivityProgress.userId, activeUser.id),
        })
      : [];

    return NextResponse.json({
      lesson: { ...lesson, audioUrl: await signedLessonAudio(lesson.audioUrl), content: getLessonBody(lesson.content), pedagogy: getLessonPedagogy(lesson.content) },
      module: lessonModule,
      course: course ? { ...course, audioUrl: await signedLessonAudio(course.audioUrl) } : course,
      materials: lessonMaterials,
      activities: lessonActivities,
      completed: progressRecord?.completed === 1,
      activityProgress: await Promise.all(activityProgress.map(async (progress) => ({ ...progress, audioResponseUrl: null, teacherAudioFeedbackUrl: await signedFeedback(progress.teacherAudioFeedbackUrl) }))),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error loading lesson detail:", error);
    return NextResponse.json({ error: "Não foi possível carregar os dados da aula." }, { status: 500 });
  }
}

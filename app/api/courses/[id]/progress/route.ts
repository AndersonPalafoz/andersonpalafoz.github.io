import { NextResponse } from "next/server";
import { db, updateCourseProgress } from "@/lib/db";
import { courses, lessonProgress, lessons, modules } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";
import { and, eq, inArray } from "drizzle-orm";
import { hasCourseProgressAccess } from "@/lib/course-access";
import { exactCourseProgressPercent } from "@/lib/enrollment-progress";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

/**
 * Registra o progresso agregado do curso DERIVADO no servidor.
 *
 * `lessonsCompleted`/`totalLessons` do corpo são ignorados de propósito:
 * antes o cliente podia declarar 200/200 e gravar 100% sem concluir aula
 * nenhuma. A conta oficial é `lessonProgress.completed = 1` sobre as aulas
 * dos módulos do curso, com percentual exato (199/200 = 99, nunca 100).
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const courseId = Number(id);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
    }

    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const user = auth.user;
    const userId = user.id;

    const course = await db.query.courses.findFirst({ where: eq(courses.id, courseId) });
    if (!course || course.deletedAt) return NextResponse.json({ error: "Curso ou usuário não encontrado." }, { status: 404 });
    if (!(await hasCourseProgressAccess(user, course))) {
      return NextResponse.json({ error: "Matricule-se no curso para registrar progresso." }, { status: 403 });
    }

    const courseModules = await db.query.modules.findMany({
      where: eq(modules.courseId, courseId),
      columns: { id: true },
    });
    const lessonRows = courseModules.length
      ? await db.query.lessons.findMany({
          where: inArray(lessons.moduleId, courseModules.map((courseModule) => courseModule.id)),
          columns: { id: true },
        })
      : [];
    const lessonIds = lessonRows.map((lesson) => lesson.id);
    const completedRows = lessonIds.length
      ? await db.query.lessonProgress.findMany({
          where: and(
            eq(lessonProgress.userId, userId),
            eq(lessonProgress.completed, 1),
            inArray(lessonProgress.lessonId, lessonIds),
          ),
          columns: { lessonId: true },
        })
      : [];
    const lessonsCompleted = new Set(completedRows.map((row) => row.lessonId)).size;
    const totalLessons = lessonIds.length;

    const result = await updateCourseProgress(userId, courseId, lessonsCompleted, totalLessons);
    return NextResponse.json({
      success: true,
      result,
      lessonsCompleted,
      totalLessons,
      percentageCompleted: exactCourseProgressPercent(lessonsCompleted, totalLessons),
    });
  } catch (error) {
    console.error("Error updating course progress:", error);
    return NextResponse.json(
      { error: "Failed to update course progress" },
      { status: 500 }
    );
  }
}

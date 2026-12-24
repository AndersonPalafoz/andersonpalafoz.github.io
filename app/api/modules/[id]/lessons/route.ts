import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { users } from "@/drizzle/schema";
import { db, getCourseById, getLessonsByModule, getModuleById } from "@/lib/db";
import { hasCourseContentAccess, isExternalCourse } from "@/lib/course-access";

export async function GET(
  _request: unknown,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const moduleId = parseInt(id);
    if (!Number.isInteger(moduleId) || moduleId <= 0) {
      return NextResponse.json({ error: "Módulo inválido." }, { status: 400 });
    }

    const lessonModule = await getModuleById(moduleId);
    if (!lessonModule) {
      return NextResponse.json({ error: "Módulo não encontrado." }, { status: 404 });
    }
    const course = await getCourseById(lessonModule.courseId);
    if (!course) {
      return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
    }

    const lessons = await getLessonsByModule(moduleId);

    // Prévia pública: títulos, duração e ordem. O conteúdo integral
    // (texto, vídeo e áudio) exige autenticação + matrícula/autorização
    // válida; curso gratuito/público continua público.
    const session = await getServerSession(authOptions);
    const user = session?.user?.email
      ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) })
      : null;
    const activeUser = user && !user.deletedAt && user.approvalStatus === "approved" && !user.mustChangePassword ? user : null;
    const hasAccess = await hasCourseContentAccess(
      activeUser ? { id: activeUser.id, role: activeUser.role, approvalStatus: activeUser.approvalStatus, deletedAt: activeUser.deletedAt } : null,
      course
    );

    // Curso externo sem vínculo: nem a prévia de títulos sai.
    if (!hasAccess && isExternalCourse(course)) {
      return NextResponse.json({ error: "Este curso externo exige autorização." }, { status: 403 });
    }

    if (!hasAccess) {
      return NextResponse.json(
        lessons.map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          duration: lesson.duration,
          order: lesson.order,
        })),
        { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=120" } }
      );
    }

    return NextResponse.json(lessons, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error fetching lessons:", error);
    return NextResponse.json(
      { error: "Failed to fetch lessons" },
      { status: 500 }
    );
  }
}

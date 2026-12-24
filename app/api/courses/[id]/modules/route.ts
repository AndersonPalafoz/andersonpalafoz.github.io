import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { users } from "@/drizzle/schema";
import { db, getCourseById, getModulesByCourse } from "@/lib/db";
import { hasCourseContentAccess, isExternalCourse } from "@/lib/course-access";

export async function GET(
  _request: unknown,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const courseId = parseInt(id);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
    }

    const course = await getCourseById(courseId);
    if (!course) {
      return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
    }

    const modules = await getModulesByCourse(courseId);

    // Prévia pública: títulos e ordem. O conteúdo integral do módulo
    // (descrição) exige autenticação + matrícula/autorização válida;
    // curso gratuito/público continua público. Mesmo padrão da rota de
    // aulas do módulo (`app/api/modules/[id]/lessons/route.ts`).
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
        modules.map((module) => ({
          id: module.id,
          title: module.title,
          order: module.order,
        })),
        { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=120" } }
      );
    }

    return NextResponse.json(modules, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error fetching modules:", error);
    return NextResponse.json(
      { error: "Failed to fetch modules" },
      { status: 500 }
    );
  }
}

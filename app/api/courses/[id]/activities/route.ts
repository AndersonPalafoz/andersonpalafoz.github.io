import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { users } from "@/drizzle/schema";
import { db, getActivities, getCourseById } from "@/lib/db";
import { hasCourseContentAccess } from "@/lib/course-access";
import { stripReadingAnswersFromMetadata } from "@/lib/reading";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const courseId = Number((await params).id);
    if (!Number.isInteger(courseId) || courseId <= 0) return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
    const course = await getCourseById(courseId);
    if (!course) return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });

    // Atividades (inclui enunciados de quiz): conteúdo integral do curso.
    // Curso gratuito continua público; curso pago exige autenticação +
    // matrícula/autorização válida, como nas rotas de aulas.
    const session = await getServerSession(authOptions);
    const user = session?.user?.email
      ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) })
      : null;
    const activeUser = user && !user.deletedAt && user.approvalStatus === "approved" && !user.mustChangePassword ? user : null;
    const hasAccess = await hasCourseContentAccess(
      activeUser ? { id: activeUser.id, role: activeUser.role } : null,
      course
    );
    if (!hasAccess) {
      return NextResponse.json({ error: "Este curso é pago. Faça login e conclua a matrícula para ver as atividades." }, { status: 403 });
    }
    const activities = await getActivities(courseId);
    // Gabarito de reading nunca vai para o aluno antes de responder.
    return NextResponse.json({ activities: activities.map((a) => ({ ...a, metadata: stripReadingAnswersFromMetadata(a.metadata) })) });
  } catch (error) {
    console.error("Error loading course activities:", error);
    return NextResponse.json({ error: "Não foi possível carregar as atividades." }, { status: 500 });
  }
}

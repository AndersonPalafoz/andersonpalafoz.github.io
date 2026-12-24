import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { users } from "@/drizzle/schema";
import { db, getActivities, getCourseById } from "@/lib/db";
import { hasCourseContentAccess } from "@/lib/course-access";
import { stripReadingAnswersFromMetadata } from "@/lib/reading";
import { stripListeningSecretsFromMetadata } from "@/lib/listening-task";

/**
 * Metadata seguro para o aluno (auditoria A1): allowlist de chaves, nunca o
 * objeto cru — campo futuro em `metadata` (gabarito, anexo do professor,
 * nota interna) não vaza por tabela. Reading e listening passam pelos
 * strips que removem gabarito/explicação/transcrição; `ttsText` também fica
 * fora nesta lista, porque ele é, na prática, a transcrição falada.
 */
function sanitizeActivityMetadataForStudent(metadata: unknown) {
  if (!metadata || typeof metadata !== "object") return {};
  const raw = metadata as Record<string, unknown>;
  const stripped = stripReadingAnswersFromMetadata(
    stripListeningSecretsFromMetadata(raw, { exposeTtsText: false }),
  ) as Record<string, unknown>;
  const safe: Record<string, unknown> = {};
  for (const key of ["tag", "order", "lessonId", "esaStage", "writing", "reading", "listening"]) {
    if (stripped[key] !== undefined) safe[key] = stripped[key];
  }
  return safe;
}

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
      activeUser
        ? { id: activeUser.id, role: activeUser.role, approvalStatus: activeUser.approvalStatus, deletedAt: activeUser.deletedAt }
        : null,
      course
    );
    if (!hasAccess) {
      return NextResponse.json({ error: "Este curso é pago. Faça login e conclua a matrícula para ver as atividades." }, { status: 403 });
    }
    const activities = await getActivities(courseId);
    // Projeção allowlist (auditoria A1): a linha inteira (`...a`) levava o
    // gabarito de listening (correctIndex/explanation/transcript/ttsText) e
    // qualquer campo futuro. Gabarito nunca vai para o aluno antes de
    // responder — nem em curso gratuito, onde visitante sem login alcança.
    return NextResponse.json({
      activities: activities.map((a) => ({
        id: a.id,
        courseId: a.courseId,
        offerId: a.offerId,
        title: a.title,
        description: a.description,
        type: a.type,
        dueDate: a.dueDate,
        sessionId: a.sessionId,
        phase: a.phase,
        required: a.required,
        graded: a.graded,
        esaStage: a.esaStage,
        lessonId: a.lessonId,
        createdAt: a.createdAt,
        metadata: sanitizeActivityMetadataForStudent(a.metadata),
      })),
    });
  } catch (error) {
    console.error("Error loading course activities:", error);
    return NextResponse.json({ error: "Não foi possível carregar as atividades." }, { status: 500 });
  }
}

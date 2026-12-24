import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { courseSessions } from "@/drizzle/schema";
import { requireTeacherOrAdmin, canManageCourse } from "@/lib/admin-auth";
import {
  isMigration0094Applied,
  loadTrailCourse,
  MIGRATION_0094_GATE_CODE,
  MIGRATION_0094_GATE_MESSAGE,
} from "@/lib/course-trail-server";
import { validateReorder } from "@/lib/course-trail";

/**
 * Reordena a trilha inteira numa transação. Duas passadas com deslocamento
 * para não colidir no índice único (courseId, order) entre sessões vivas.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const courseId = Number((await params).id);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
  }
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  if (!(await isMigration0094Applied())) {
    return NextResponse.json(
      { error: MIGRATION_0094_GATE_MESSAGE, code: MIGRATION_0094_GATE_CODE },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const course = await loadTrailCourse(courseId);
  if (!course) return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
  if (!(await canManageCourse(session, courseId))) {
    return NextResponse.json(
      { error: "Professores só gerenciam a trilha dos próprios cursos." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => ({}));
  const current = await db
    .select({ id: courseSessions.id })
    .from(courseSessions)
    .where(and(eq(courseSessions.courseId, courseId), isNull(courseSessions.deletedAt)));
  const orderedIds = validateReorder(
    current.map((row) => row.id),
    body?.orderedIds,
  );
  if (!orderedIds) {
    return NextResponse.json(
      { error: "Reordenação inválida: envie todas as sessões da trilha, sem repetição." },
      { status: 400 },
    );
  }

  const OFFSET = 100000;
  await db.transaction(async (tx) => {
    for (const [index, sessionId] of orderedIds.entries()) {
      await tx
        .update(courseSessions)
        .set({ order: OFFSET + index + 1, updatedAt: new Date() })
        .where(eq(courseSessions.id, sessionId));
    }
    for (const [index, sessionId] of orderedIds.entries()) {
      await tx
        .update(courseSessions)
        .set({ order: index + 1, updatedAt: new Date() })
        .where(eq(courseSessions.id, sessionId));
    }
  });
  return NextResponse.json({ success: true, orderedIds });
}

import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { courses, enrollments, lessonNotes, lessons, modules } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";
import { decideNoteSave, isVisibleNote } from "@/lib/notes";

export const dynamic = "force-dynamic";

/**
 * Anotações pessoais do aluno (uma por aula, na conta — servidor).
 *
 * GET    ?lessonId=  anotação da aula (ou null)
 * GET    ?lessons=1  aulas dos cursos matriculados, para CRIAR anotação
 *                    fora da tela da aula (com hasNote)
 * GET                lista das anotações (sem registros vazios legados)
 * POST/PUT           criar ou editar (upsert); salvar vazio limpa de
 *                    verdade e apaga o registro
 * DELETE ?lessonId=  excluir
 */

function userIdFromSession(session: { user?: { id?: string | null } } | null) { const value = Number(session?.user?.id); return Number.isInteger(value) && value > 0 ? value : null; }
function lessonIdFrom(request: Request, body?: { lessonId?: number }) { const raw = body?.lessonId ?? new URL(request.url).searchParams.get("lessonId"); const value = Number(raw); return Number.isInteger(value) && value > 0 ? value : null; }

async function approvedUserId(): Promise<{ userId: number } | { response: NextResponse }> {
  const sessionUserId = userIdFromSession(await getServerSession(authOptions));
  if (!sessionUserId) {
    return { response: NextResponse.json({ error: "Autenticação necessária." }, { status: 401 }) };
  }
  const auth = await requireApprovedUser();
  if (!auth) {
    return { response: NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 }) };
  }
  return { userId: auth.user.id };
}

export async function GET(request: Request) {
  const auth = await approvedUserId();
  if ("response" in auth) return auth.response;
  const userId = auth.userId;
  const params = new URL(request.url).searchParams;

  if (params.get("lessons") === "1") {
    const rows = await db
      .select({
        lessonId: lessons.id,
        lessonTitle: lessons.title,
        moduleTitle: modules.title,
        courseTitle: courses.title,
      })
      .from(enrollments)
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .innerJoin(modules, eq(modules.courseId, courses.id))
      .innerJoin(lessons, eq(lessons.moduleId, modules.id))
      .where(eq(enrollments.userId, userId))
      .orderBy(asc(courses.title), asc(modules.order), asc(lessons.order))
      .limit(300);
    const own = await db
      .select({ lessonId: lessonNotes.lessonId, note: lessonNotes.note, deletedByAdminAt: lessonNotes.deletedByAdminAt })
      .from(lessonNotes)
      .where(eq(lessonNotes.userId, userId));
    const withNote = new Set(own.filter(isVisibleNote).map((note) => note.lessonId));
    const seen = new Set<number>();
    const available = rows.filter((row) => {
      if (seen.has(row.lessonId)) return false;
      seen.add(row.lessonId);
      return true;
    });
    return NextResponse.json(
      { lessons: available.map((row) => ({ ...row, hasNote: withNote.has(row.lessonId) })) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const lessonId = lessonIdFrom(request);
  if (lessonId) {
    const note = await db.query.lessonNotes.findFirst({ where: and(eq(lessonNotes.userId, userId), eq(lessonNotes.lessonId, lessonId)) });
    return NextResponse.json(
      { note: note && isVisibleNote(note) ? { ...note, note: note.deletedByAdminAt ? "" : note.note } : null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const notes = await db.query.lessonNotes.findMany({ where: eq(lessonNotes.userId, userId), with: { lesson: true }, orderBy: desc(lessonNotes.updatedAt) });
  return NextResponse.json(
    { notes: notes.filter(isVisibleNote).map((n) => ({ ...n, note: n.deletedByAdminAt ? "" : n.note })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

async function saveNote(request: Request) {
  const auth = await approvedUserId();
  if ("response" in auth) return auth.response;
  const userId = auth.userId;
  const body = await request.json().catch(() => null);
  const lessonId = lessonIdFrom(request, body ?? undefined);
  if (!lessonId) return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });

  const [lesson, existing] = await Promise.all([
    db.query.lessons.findFirst({ where: eq(lessons.id, lessonId), columns: { id: true } }),
    db.query.lessonNotes.findFirst({ where: and(eq(lessonNotes.userId, userId), eq(lessonNotes.lessonId, lessonId)) }),
  ]);
  const decision = decideNoteSave({
    note: body?.note,
    lessonExists: Boolean(lesson),
    deletedByAdmin: Boolean(existing?.deletedByAdminAt),
  });
  if (decision.action === "reject") {
    return NextResponse.json({ error: decision.error }, { status: decision.status });
  }
  if (decision.action === "clear") {
    // Limpar apaga o registro: nada de anotação vazia fantasma na lista.
    if (existing) {
      await db.delete(lessonNotes).where(and(eq(lessonNotes.userId, userId), eq(lessonNotes.lessonId, lessonId)));
    }
    return NextResponse.json({ note: null, removed: true });
  }
  // Upsert atômico no índice único (userId, lessonId): criar/editar
  // anotação preenchida não falha por corrida com outra gravação.
  const [saved] = await db.insert(lessonNotes)
    .values({ userId, lessonId, note: decision.text })
    .onConflictDoUpdate({ target: [lessonNotes.userId, lessonNotes.lessonId], set: { note: decision.text, updatedAt: new Date() } })
    .returning();
  return NextResponse.json({ note: saved }, { status: existing ? 200 : 201 });
}

export const POST = saveNote;
export const PUT = saveNote;

export async function DELETE(request: Request) {
  const auth = await approvedUserId();
  if ("response" in auth) return auth.response;
  const userId = auth.userId;
  const lessonId = lessonIdFrom(request);
  if (!lessonId) return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
  const existing = await db.query.lessonNotes.findFirst({ where: and(eq(lessonNotes.userId, userId), eq(lessonNotes.lessonId, lessonId)) });
  if (existing?.deletedByAdminAt) return NextResponse.json({ removed: true });
  await db.delete(lessonNotes).where(and(eq(lessonNotes.userId, userId), eq(lessonNotes.lessonId, lessonId)));
  return NextResponse.json({ removed: true });
}

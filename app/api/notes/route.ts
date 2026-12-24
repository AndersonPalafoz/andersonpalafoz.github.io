import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { lessonNotes } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";
import { normalizeLessonText } from "@/lib/lesson-text";

function userIdFromSession(session: { user?: { id?: string | null } } | null) { const value = Number(session?.user?.id); return Number.isInteger(value) && value > 0 ? value : null; }
function lessonIdFrom(request: Request, body?: { lessonId?: number }) { const raw = body?.lessonId ?? new URL(request.url).searchParams.get("lessonId"); const value = Number(raw); return Number.isInteger(value) && value > 0 ? value : null; }

export async function GET(request: Request) {
  const sessionUserId = userIdFromSession(await getServerSession(authOptions));
  const auth = sessionUserId ? await requireApprovedUser() : null;
  if (sessionUserId && !auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  const userId = auth?.user.id ?? null;
  const lessonId = lessonIdFrom(request);
  if (!userId) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  if (lessonId) {
    const note = await db.query.lessonNotes.findFirst({ where: and(eq(lessonNotes.userId, userId), eq(lessonNotes.lessonId, lessonId)) });
    return NextResponse.json({ note: note ? { ...note, note: note.deletedByAdminAt ? "" : note.note } : null });
  }
  const notes = await db.query.lessonNotes.findMany({ where: eq(lessonNotes.userId, userId), with: { lesson: true }, orderBy: desc(lessonNotes.updatedAt) });
  return NextResponse.json({ notes: notes.map((n) => ({ ...n, note: n.deletedByAdminAt ? "" : n.note })) });
}

export async function PUT(request: Request) {
  const sessionUserId = userIdFromSession(await getServerSession(authOptions));
  const auth = sessionUserId ? await requireApprovedUser() : null;
  if (sessionUserId && !auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  const userId = auth?.user.id ?? null;
  const body = await request.json();
  const lessonId = lessonIdFrom(request, body);
  if (!userId || !lessonId) return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
  // Preenchida é aceita e guardada; vazia só limpa. Só o limite rejeita.
  const normalized = normalizeLessonText(body.note, "A anotação");
  if (!normalized.ok) return NextResponse.json({ error: normalized.error }, { status: 400 });
  const existing = await db.query.lessonNotes.findFirst({ where: and(eq(lessonNotes.userId, userId), eq(lessonNotes.lessonId, lessonId)) });
  if (existing?.deletedByAdminAt) return NextResponse.json({ error: "Esta anotação foi excluída por um administrador e não pode mais ser editada." }, { status: 403 });
  // Upsert atômico no índice único (userId, lessonId): salvar anotação
  // preenchida não falha por corrida com outra gravação da mesma aula.
  const [saved] = await db.insert(lessonNotes)
    .values({ userId, lessonId, note: normalized.text })
    .onConflictDoUpdate({ target: [lessonNotes.userId, lessonNotes.lessonId], set: { note: normalized.text, updatedAt: new Date() } })
    .returning();
  return NextResponse.json({ note: saved }, { status: existing ? 200 : 201 });
}

export async function DELETE(request: Request) {
  const sessionUserId = userIdFromSession(await getServerSession(authOptions));
  const auth = sessionUserId ? await requireApprovedUser() : null;
  if (sessionUserId && !auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  const userId = auth?.user.id ?? null;
  const lessonId = lessonIdFrom(request);
  if (!userId || !lessonId) return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
  const existing = await db.query.lessonNotes.findFirst({ where: and(eq(lessonNotes.userId, userId), eq(lessonNotes.lessonId, lessonId)) });
  if (existing?.deletedByAdminAt) return NextResponse.json({ removed: true });
  await db.delete(lessonNotes).where(and(eq(lessonNotes.userId, userId), eq(lessonNotes.lessonId, lessonId)));
  return NextResponse.json({ removed: true });
}

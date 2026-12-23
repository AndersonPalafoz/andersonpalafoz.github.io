import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { canManageCourseOffer, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { attendances, classSessions, courses, users } from "@/drizzle/schema";

async function canManageAttendance() {
  return requireTeacherOrAdmin();
}

const ATTENDANCE_STATUSES = ["present", "absent", "justified"] as const;
const MAX_ATTENDANCE_BULK = 200;
function isValidAttendanceStatus(value: unknown): value is (typeof ATTENDANCE_STATUSES)[number] {
  return typeof value === "string" && (ATTENDANCE_STATUSES as readonly string[]).includes(value);
}

export async function GET(request: NextRequest) {
  const rawOfferId = request.nextUrl.searchParams.get("offerId");
  const offerId = rawOfferId ? Number(rawOfferId) : null;
  const user = await canManageAttendance();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  if (user.user.role === "professor" && (!offerId || !Number.isInteger(offerId) || !(await canManageCourseOffer(user, offerId)))) {
    return NextResponse.json({ error: "Acesso restrito às turmas atribuídas ao professor." }, { status: 403 });
  }
  const rows = await db.select({
    attendanceId: attendances.id,
    studentId: users.id,
    sessionId: classSessions.id,
    sessionTitle: classSessions.title,
    scheduledAt: classSessions.scheduledAt,
    courseTitle: courses.title,
    studentName: users.name,
    studentEmail: users.email,
    status: attendances.status,
    notes: attendances.notes,
  }).from(attendances)
    .innerJoin(classSessions, eq(attendances.sessionId, classSessions.id))
    .innerJoin(users, eq(attendances.studentId, users.id))
    .leftJoin(courses, eq(classSessions.courseId, courses.id))
    .where(offerId && Number.isInteger(offerId) ? eq(classSessions.offerId, offerId) : undefined)
    .orderBy(asc(classSessions.scheduledAt), asc(users.name));

  return NextResponse.json({ records: rows });
}

export async function PATCH(request: NextRequest) {
  const user = await canManageAttendance();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    const body = await request.json() as { attendanceId?: number; sessionId?: number; offerId?: number; status?: "present" | "absent" | "justified"; notes?: string | null };
    if (!body.attendanceId || !body.sessionId || !body.offerId || !body.status) {
      return NextResponse.json({ error: "attendanceId, sessionId, offerId e status são obrigatórios." }, { status: 400 });
    }
    if (!isValidAttendanceStatus(body.status)) {
      return NextResponse.json({ error: "Status de presença inválido." }, { status: 400 });
    }
    if (user.user.role === "professor" && !(await canManageCourseOffer(user, body.offerId))) {
      return NextResponse.json({ error: "Acesso restrito às turmas atribuídas ao professor." }, { status: 403 });
    }
    const session = await db.query.classSessions.findFirst({ where: and(eq(classSessions.id, body.sessionId), eq(classSessions.offerId, body.offerId)) });
    if (!session) return NextResponse.json({ error: "Sessão não encontrada nesta turma." }, { status: 404 });
    const [updated] = await db.update(attendances)
      .set({ status: body.status, present: body.status === "present", notes: body.notes ?? null })
      .where(and(eq(attendances.id, body.attendanceId), eq(attendances.sessionId, body.sessionId)))
      .returning({ id: attendances.id });
    if (!updated) return NextResponse.json({ error: "Registro de presença não encontrado nesta turma." }, { status: 404 });
    return NextResponse.json({ updated: true });
  } catch (error) {
    console.error("Erro ao atualizar presença:", error);
    return NextResponse.json({ error: "Não foi possível atualizar a presença." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const user = await canManageAttendance();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    const body = await request.json() as { attendanceId?: number; sessionId?: number; offerId?: number };
    if (!body.attendanceId || !body.sessionId || !body.offerId) {
      return NextResponse.json({ error: "attendanceId, sessionId e offerId são obrigatórios." }, { status: 400 });
    }
    if (user.user.role === "professor" && !(await canManageCourseOffer(user, body.offerId))) {
      return NextResponse.json({ error: "Acesso restrito às turmas atribuídas ao professor." }, { status: 403 });
    }
    const session = await db.query.classSessions.findFirst({ where: and(eq(classSessions.id, body.sessionId), eq(classSessions.offerId, body.offerId)) });
    if (!session) return NextResponse.json({ error: "Sessão não encontrada nesta turma." }, { status: 404 });
    const deleted = await db.delete(attendances)
      .where(and(eq(attendances.id, body.attendanceId), eq(attendances.sessionId, body.sessionId)))
      .returning({ id: attendances.id });
    if (!deleted.length) return NextResponse.json({ error: "Registro de presença não encontrado nesta turma." }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Erro ao excluir presença:", error);
    return NextResponse.json({ error: "Não foi possível excluir a presença." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await canManageAttendance();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    const body = await request.json() as {
      action?: "createSession" | "bulkUpdate";
      records?: Array<{ attendanceId: number; sessionId: number; status: "present" | "absent" | "justified" }>;
      title?: string;
      courseId?: number | null;
      offerId?: number | null;
      scheduledAt?: string;
      modality?: "individual" | "group" | "hybrid";
      attendance?: Array<{ studentId: number; status: "present" | "absent" | "justified"; notes?: string }>;
    };
    if (body.action === "bulkUpdate") {
      if (!Array.isArray(body.records) || body.records.length === 0) return NextResponse.json({ error: "Nenhum registro foi selecionado." }, { status: 400 });
      if (body.records.length > MAX_ATTENDANCE_BULK) return NextResponse.json({ error: `Atualize no máximo ${MAX_ATTENDANCE_BULK} registros por lote.` }, { status: 400 });
      // Pré-valida todos (IDs, status e escopo) antes de gravar qualquer um.
      for (const record of body.records) {
        if (!Number.isInteger(record?.attendanceId) || record.attendanceId <= 0 || !Number.isInteger(record?.sessionId) || record.sessionId <= 0 || !isValidAttendanceStatus(record?.status)) {
          return NextResponse.json({ error: "Registro de presença inválido." }, { status: 400 });
        }
      }
      const sessionIds = [...new Set(body.records.map((record) => record.sessionId))];
      for (const sessionId of sessionIds) {
        const targetSession = await db.query.classSessions.findFirst({ where: eq(classSessions.id, sessionId), columns: { id: true, offerId: true } });
        if (!targetSession || (user.user.role === "professor" && (!targetSession.offerId || !(await canManageCourseOffer(user, targetSession.offerId))))) {
          return NextResponse.json({ error: "Acesso restrito às turmas atribuídas ao professor." }, { status: 403 });
        }
      }
      for (const record of body.records) {
        await db.update(attendances).set({ status: record.status, present: record.status === "present" }).where(and(eq(attendances.id, record.attendanceId), eq(attendances.sessionId, record.sessionId)));
      }
      return NextResponse.json({ updated: body.records.length });
    }

    if (!body.title?.trim() || !body.scheduledAt) return NextResponse.json({ error: "Título e data da sessão são obrigatórios." }, { status: 400 });
    if (body.attendance !== undefined && !Array.isArray(body.attendance)) return NextResponse.json({ error: "Lista de presença inválida." }, { status: 400 });
    if ((body.attendance?.length ?? 0) > MAX_ATTENDANCE_BULK) return NextResponse.json({ error: `Registre no máximo ${MAX_ATTENDANCE_BULK} presenças por sessão.` }, { status: 400 });
    for (const item of body.attendance ?? []) {
      if (!Number.isInteger(item?.studentId) || item.studentId <= 0 || !isValidAttendanceStatus(item?.status)) {
        return NextResponse.json({ error: "Registro de presença inválido." }, { status: 400 });
      }
    }
    if (user.user.role === "professor" && (!body.offerId || !(await canManageCourseOffer(user, body.offerId)))) {
      return NextResponse.json({ error: "Acesso restrito às turmas atribuídas ao professor." }, { status: 403 });
    }

    const [session] = await db.insert(classSessions).values({
      title: body.title.trim(),
      courseId: body.courseId || null,
      offerId: body.offerId || null,
      teacherId: user.user.id!,
      scheduledAt: new Date(body.scheduledAt),
      modality: body.modality || "group",
      status: "completed",
    }).returning();

    if (body.attendance?.length) {
      await db.insert(attendances).values(body.attendance.map((item) => ({
        sessionId: session.id,
        studentId: item.studentId,
        status: item.status,
        notes: item.notes || null,
      })));
    }

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error("Erro ao salvar chamada:", error);
    return NextResponse.json({ error: "Não foi possível salvar a chamada." }, { status: 500 });
  }
}

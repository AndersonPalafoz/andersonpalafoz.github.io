import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { canManageCourseOffer, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { isAdminRole } from "@/lib/role-capabilities";
import {
  attendances,
  classSessions,
  courseOfferStudents,
  courseOfferTeacherAssignments,
  courseOffers,
  courses,
  users,
} from "@/drizzle/schema";
import {
  isAttendanceStatus,
  isPositiveInt,
  parseAttendanceRecords,
  parseSessionFields,
} from "@/lib/avaliacoes-chamada";
import { decodeAttendanceFromStorage, encodeAttendanceForStorage } from "@/lib/attendance-storage";
import { getExcusedAttendancePolicies } from "@/lib/attendance-policy-server";
import { DEFAULT_EXCUSED_ATTENDANCE_POLICY } from "@/lib/attendance-rule";

const MAX_ATTENDANCE_BULK = 200;

/** Turmas (ofertas) que o professor gerencia: dono ou atribuído. */
async function getManagedOfferIds(teacherId: number): Promise<number[]> {
  const offers = await db
    .select({ id: courseOffers.id })
    .from(courseOffers)
    .leftJoin(
      courseOfferTeacherAssignments,
      and(
        eq(courseOfferTeacherAssignments.offerId, courseOffers.id),
        eq(courseOfferTeacherAssignments.teacherId, teacherId),
      ),
    )
    .where(and(
      isNull(courseOffers.deletedAt),
      or(eq(courseOffers.ownerTeacherId, teacherId), eq(courseOfferTeacherAssignments.teacherId, teacherId)),
    ));
  return [...new Set(offers.map((offer) => offer.id))];
}

export async function GET(request: NextRequest) {
  const user = await requireTeacherOrAdmin();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    const rawOfferId = request.nextUrl.searchParams.get("offerId");
    const offerId = rawOfferId ? Number(rawOfferId) : null;
    if (rawOfferId && !isPositiveInt(offerId)) {
      return NextResponse.json({ error: "Turma inválida." }, { status: 400 });
    }

    // Professor sem offerId vê as próprias turmas (antes: 403 sempre, e a
    // tela /admin/chamada chama sem offerId — professor nunca carregava).
    // Com offerId, só se gerenciar aquela turma. Admin vê tudo.
    let offerScope: number[] | null = null;
    if (!isAdminRole(user.user.role)) {
      if (!user.user.id) return NextResponse.json({ records: [] });
      if (offerId) {
        if (!(await canManageCourseOffer(user, offerId))) {
          return NextResponse.json({ error: "Acesso restrito às turmas atribuídas ao professor." }, { status: 403 });
        }
        offerScope = [offerId];
      } else {
        offerScope = await getManagedOfferIds(user.user.id);
        if (offerScope.length === 0) return NextResponse.json({ records: [] });
      }
    } else if (offerId) {
      offerScope = [offerId];
    }

    const rows = await db.select({
      attendanceId: attendances.id,
      studentId: users.id,
      sessionId: classSessions.id,
      offerId: classSessions.offerId,
      courseId: classSessions.courseId,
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
      .where(offerScope ? inArray(classSessions.offerId, offerScope) : undefined)
      .orderBy(asc(classSessions.scheduledAt), asc(users.name));

    const [offerPolicies, coursePolicies] = await Promise.all([
      getExcusedAttendancePolicies("offer", rows.map((row) => row.offerId)),
      getExcusedAttendancePolicies("course", rows.map((row) => row.courseId)),
    ]);
    return NextResponse.json({
      records: rows.map((row) => ({
        ...decodeAttendanceFromStorage(row),
        excusedPolicy: (row.offerId ? offerPolicies.get(row.offerId) : undefined)
          ?? (row.courseId ? coursePolicies.get(row.courseId) : undefined)
          ?? DEFAULT_EXCUSED_ATTENDANCE_POLICY,
      })),
    });
  } catch (error) {
    console.error("Erro ao carregar chamada:", error);
    return NextResponse.json({ error: "Não foi possível carregar a frequência." }, { status: 500 });
  }
}

async function scopedSession(user: NonNullable<Awaited<ReturnType<typeof requireTeacherOrAdmin>>>, sessionId: number, offerId: number) {
  if (!isAdminRole(user.user.role) && !(await canManageCourseOffer(user, offerId))) return null;
  return db.query.classSessions.findFirst({
    where: and(eq(classSessions.id, sessionId), eq(classSessions.offerId, offerId)),
  });
}

export async function PATCH(request: NextRequest) {
  const user = await requireTeacherOrAdmin();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    const body = await request.json().catch(() => null) as { attendanceId?: number; sessionId?: number; offerId?: number; status?: string; notes?: string | null } | null;
    if (!body || !isPositiveInt(body.attendanceId) || !isPositiveInt(body.sessionId) || !isPositiveInt(body.offerId)) {
      return NextResponse.json({ error: "attendanceId, sessionId e offerId são obrigatórios." }, { status: 400 });
    }
    if (!isAttendanceStatus(body.status)) {
      return NextResponse.json({ error: "Status de presença inválido." }, { status: 400 });
    }
    if (typeof body.notes === "string" && body.notes.trim().length > 2000) {
      return NextResponse.json({ error: "A anotação da presença deve ter no máximo 2000 caracteres." }, { status: 400 });
    }
    const session = await scopedSession(user, body.sessionId, body.offerId);
    if (!session) return NextResponse.json({ error: "Sessão não encontrada nesta turma." }, { status: 404 });
    const [updated] = await db.update(attendances)
      .set(encodeAttendanceForStorage(body.status, body.notes))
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
  const user = await requireTeacherOrAdmin();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    const body = await request.json().catch(() => null) as { attendanceId?: number; sessionId?: number; offerId?: number } | null;
    if (!body || !isPositiveInt(body.attendanceId) || !isPositiveInt(body.sessionId) || !isPositiveInt(body.offerId)) {
      return NextResponse.json({ error: "attendanceId, sessionId e offerId são obrigatórios." }, { status: 400 });
    }
    const session = await scopedSession(user, body.sessionId, body.offerId);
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
  const user = await requireTeacherOrAdmin();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  try {
    const body = await request.json().catch(() => null) as {
      action?: string;
      records?: Array<{ attendanceId: number; sessionId: number; status: string }>;
      title?: string;
      courseId?: number | null;
      offerId?: number | null;
      scheduledAt?: string;
      durationMinutes?: number;
      modality?: string;
      attendance?: Array<{ studentId: number; status: string; notes?: string }>;
    } | null;
    if (!body) return NextResponse.json({ error: "Dados da chamada inválidos." }, { status: 400 });

    if (body.action === "bulkUpdate") {
      if (!Array.isArray(body.records) || body.records.length === 0) return NextResponse.json({ error: "Nenhum registro foi selecionado." }, { status: 400 });
      if (body.records.length > MAX_ATTENDANCE_BULK) return NextResponse.json({ error: `Atualize no máximo ${MAX_ATTENDANCE_BULK} registros por lote.` }, { status: 400 });
      const seen = new Set<number>();
      for (const record of body.records) {
        if (!isPositiveInt(record?.attendanceId) || !isPositiveInt(record?.sessionId) || !isAttendanceStatus(record?.status)) {
          return NextResponse.json({ error: "Registro de presença inválido." }, { status: 400 });
        }
        if (seen.has(record.attendanceId)) return NextResponse.json({ error: "A seleção tem registro repetido." }, { status: 400 });
        seen.add(record.attendanceId);
      }
      // Escopo + existência conferidos antes de gravar qualquer um: lote
      // parcialmente inválido não altera nada (antes gravava o que existia
      // e respondia sucesso com a contagem pedida, não a real).
      const sessionIds = [...new Set(body.records.map((record) => record.sessionId))];
      const sessions = await db.select({ id: classSessions.id, offerId: classSessions.offerId })
        .from(classSessions).where(inArray(classSessions.id, sessionIds));
      if (sessions.length !== sessionIds.length) {
        return NextResponse.json({ error: "Sessão não encontrada nesta turma." }, { status: 404 });
      }
      if (!isAdminRole(user.user.role)) {
        for (const session of sessions) {
          if (!session.offerId || !(await canManageCourseOffer(user, session.offerId))) {
            return NextResponse.json({ error: "Acesso restrito às turmas atribuídas ao professor." }, { status: 403 });
          }
        }
      }
      const existing = await db.select({ id: attendances.id, sessionId: attendances.sessionId, notes: attendances.notes })
        .from(attendances).where(inArray(attendances.id, [...seen]));
      const existingKeys = new Set(existing.map((row) => `${row.id}:${row.sessionId}`));
      if (body.records.some((record) => !existingKeys.has(`${record.attendanceId}:${record.sessionId}`))) {
        return NextResponse.json({ error: "Registro de presença não encontrado nesta turma." }, { status: 404 });
      }
      const notesById = new Map(existing.map((row) => [row.id, row.notes]));
      const updated = await db.transaction(async (tx) => {
        let count = 0;
        for (const record of body.records!) {
          const rows = await tx.update(attendances)
            .set(encodeAttendanceForStorage(record.status as "present" | "absent" | "late" | "justified", decodeAttendanceFromStorage({ status: "present", notes: notesById.get(record.attendanceId) }).notes))
            .where(and(eq(attendances.id, record.attendanceId), eq(attendances.sessionId, record.sessionId)))
            .returning({ id: attendances.id });
          count += rows.length;
        }
        return count;
      });
      return NextResponse.json({ updated });
    }

    // Criar sessão/chamada avulsa: mesma validação da rota de sessões da
    // turma interna (turma existe, curso confere, aluno pertence à turma,
    // present derivado do status, transação sessão+presenças).
    const fields = parseSessionFields(body, { modality: "group", status: "completed" });
    if (!fields.ok) return NextResponse.json({ error: fields.error }, { status: 400 });
    const records = parseAttendanceRecords(body.attendance, MAX_ATTENDANCE_BULK);
    if (!records.ok) return NextResponse.json({ error: records.error }, { status: 400 });

    const offerId = body.offerId ?? null;
    if (offerId !== null && !isPositiveInt(offerId)) {
      return NextResponse.json({ error: "Turma inválida." }, { status: 400 });
    }
    if (!isAdminRole(user.user.role) && (!offerId || !(await canManageCourseOffer(user, offerId)))) {
      return NextResponse.json({ error: "Acesso restrito às turmas atribuídas ao professor." }, { status: 403 });
    }

    let courseId = body.courseId ?? null;
    if (offerId) {
      const offer = await db.query.courseOffers.findFirst({
        where: and(eq(courseOffers.id, offerId), isNull(courseOffers.deletedAt)),
        columns: { id: true, courseId: true },
      });
      if (!offer) return NextResponse.json({ error: "Turma não encontrada." }, { status: 404 });
      if (courseId !== null && courseId !== offer.courseId) {
        return NextResponse.json({ error: "O curso não corresponde a esta turma." }, { status: 400 });
      }
      courseId = offer.courseId;
      if (records.value.length) {
        const enrolled = await db.select({ userId: courseOfferStudents.userId })
          .from(courseOfferStudents)
          .where(and(
            eq(courseOfferStudents.offerId, offerId),
            inArray(courseOfferStudents.userId, records.value.map((record) => record.studentId)),
          ));
        const enrolledIds = new Set(enrolled.map((row) => row.userId));
        if (records.value.some((record) => !enrolledIds.has(record.studentId))) {
          return NextResponse.json({ error: "A lista contém alunos que não pertencem a esta turma." }, { status: 403 });
        }
      }
    } else if (courseId !== null) {
      if (!isPositiveInt(courseId)) return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
      const course = await db.query.courses.findFirst({
        where: and(eq(courses.id, courseId), isNull(courses.deletedAt)),
        columns: { id: true },
      });
      if (!course) return NextResponse.json({ error: "Curso não encontrado ou na lixeira." }, { status: 400 });
    }
    if (!user.user.id) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

    const session = await db.transaction(async (tx) => {
      const [created] = await tx.insert(classSessions).values({
        title: fields.value.title,
        courseId,
        offerId,
        teacherId: user.user.id!,
        scheduledAt: fields.value.scheduledAt,
        durationMinutes: fields.value.durationMinutes,
        modality: fields.value.modality,
        status: fields.value.status,
      }).returning();
      if (records.value.length) {
        await tx.insert(attendances).values(records.value.map((record) => ({
          sessionId: created.id,
          studentId: record.studentId,
          ...encodeAttendanceForStorage(record.status, record.notes),
        })));
      }
      return created;
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error("Erro ao salvar chamada:", error);
    return NextResponse.json({ error: "Não foi possível salvar a chamada." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { canManageCourseOffer, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { isAdminRole } from "@/lib/role-capabilities";
import {
  attendances,
  classSessions,
  courseOfferAttendance,
  courseOfferStudents,
  courseOfferTeacherAssignments,
  courseOffers,
  courses,
  externalClassAttendance,
  externalClasses,
  externalClassTeacherAssignments,
  externalStudents,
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
import {
  flattenExternalAttendanceForReport,
  type ExternalAttendanceRowInput,
  type ExternalAttendanceStudentInput,
} from "@/lib/external-attendance-report";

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

/**
 * Chamada das turmas externas no mesmo relatório geral, somente leitura:
 * editar continua na turma externa. Sem isto, o relatório do admin só via
 * turmas internas e o texto da regra caía no padrão ("conta como falta")
 * mesmo com turma externa neutra lançada.
 */
async function getExternalReportRecords(
  user: NonNullable<Awaited<ReturnType<typeof requireTeacherOrAdmin>>>,
  offerId: number | null,
) {
  const isAdmin = isAdminRole(user.user.role);
  let classScope: number[] | null = null;
  if (!isAdmin) {
    if (!user.user.id) return [];
    const delegated = await db.select({ externalClassId: externalClassTeacherAssignments.externalClassId })
      .from(externalClassTeacherAssignments)
      .where(eq(externalClassTeacherAssignments.teacherId, user.user.id));
    const own = await db.select({ id: externalClasses.id }).from(externalClasses)
      .where(and(eq(externalClasses.teacherId, user.user.id), isNull(externalClasses.deletedAt)));
    classScope = [...new Set([...own.map((row) => row.id), ...delegated.map((row) => row.externalClassId)])];
    if (classScope.length === 0) return [];
  }
  if (offerId) {
    const linked = await db.select({ sourceExternalClassId: courseOffers.sourceExternalClassId })
      .from(courseOffers).where(eq(courseOffers.id, offerId));
    const linkedClassId = linked[0]?.sourceExternalClassId ?? null;
    if (!linkedClassId) return [];
    classScope = classScope ? classScope.filter((id) => id === linkedClassId) : [linkedClassId];
    if (classScope.length === 0) return [];
  }

  const classes = await db.select({
    id: externalClasses.id,
    className: externalClasses.className,
    courseName: externalClasses.courseName,
  }).from(externalClasses)
    .where(classScope
      ? and(inArray(externalClasses.id, classScope), isNull(externalClasses.deletedAt))
      : isNull(externalClasses.deletedAt));
  if (classes.length === 0) return [];
  const classIds = classes.map((item) => item.id);

  const [policies, students, linkedOffers, legacyRows] = await Promise.all([
    getExcusedAttendancePolicies("externalClass", classIds),
    db.select({
      id: externalStudents.id,
      externalClassId: externalStudents.externalClassId,
      name: externalStudents.name,
      socialName: externalStudents.socialName,
      email: externalStudents.email,
    }).from(externalStudents).where(inArray(externalStudents.externalClassId, classIds)),
    db.select({ id: courseOffers.id, sourceExternalClassId: courseOffers.sourceExternalClassId })
      .from(courseOffers)
      .where(and(inArray(courseOffers.sourceExternalClassId, classIds), isNull(courseOffers.deletedAt))),
    db.select({
      id: externalClassAttendance.id,
      externalClassId: externalClassAttendance.externalClassId,
      date: externalClassAttendance.date,
      attendanceData: externalClassAttendance.attendanceData,
    }).from(externalClassAttendance).where(inArray(externalClassAttendance.externalClassId, classIds)),
  ]);

  const studentsByClass = new Map<number, Map<string, ExternalAttendanceStudentInput>>();
  for (const student of students) {
    const byKey = studentsByClass.get(student.externalClassId) ?? new Map();
    byKey.set(String(student.id), {
      key: String(student.id),
      name: student.socialName || student.name,
      email: student.email,
    });
    studentsByClass.set(student.externalClassId, byKey);
  }

  const rows: ExternalAttendanceRowInput[] = legacyRows.map((row) => ({ ...row, source: "legacy" as const }));
  const offerIds = linkedOffers.map((offer) => offer.id);
  if (offerIds.length > 0) {
    const classIdByOfferId = new Map(linkedOffers.map((offer) => [offer.id, offer.sourceExternalClassId!]));
    const [offerStudents, offerRows] = await Promise.all([
      db.select({
        id: courseOfferStudents.id,
        offerId: courseOfferStudents.offerId,
        externalStudentId: courseOfferStudents.externalStudentId,
        name: courseOfferStudents.name,
        socialName: courseOfferStudents.socialName,
        email: courseOfferStudents.email,
      }).from(courseOfferStudents).where(inArray(courseOfferStudents.offerId, offerIds)),
      db.select({
        id: courseOfferAttendance.id,
        offerId: courseOfferAttendance.offerId,
        date: courseOfferAttendance.date,
        attendanceData: courseOfferAttendance.attendanceData,
      }).from(courseOfferAttendance).where(inArray(courseOfferAttendance.offerId, offerIds)),
    ]);
    const keyByOfferStudent = new Map<string, string>();
    for (const student of offerStudents) {
      const classId = classIdByOfferId.get(student.offerId);
      if (!classId) continue;
      const key = student.externalStudentId ? String(student.externalStudentId) : `offer-${student.id}`;
      keyByOfferStudent.set(`${student.offerId}:${student.id}`, key);
      const byKey = studentsByClass.get(classId) ?? new Map();
      if (!byKey.has(key)) {
        byKey.set(key, { key, name: student.socialName || student.name, email: student.email });
      }
      studentsByClass.set(classId, byKey);
    }
    for (const row of offerRows) {
      const classId = classIdByOfferId.get(row.offerId);
      if (!classId) continue;
      const studentKeyByStoredId = new Map<string, string>();
      for (const student of offerStudents) {
        if (student.offerId !== row.offerId) continue;
        const key = keyByOfferStudent.get(`${row.offerId}:${student.id}`);
        if (key) studentKeyByStoredId.set(String(student.id), key);
      }
      rows.push({
        id: row.id,
        externalClassId: classId,
        date: row.date,
        attendanceData: row.attendanceData,
        source: "offer",
        studentKeyByStoredId,
      });
    }
  }

  return flattenExternalAttendanceForReport(
    classes.map((item) => ({ ...item, excusedPolicy: policies.get(item.id) ?? DEFAULT_EXCUSED_ATTENDANCE_POLICY })),
    studentsByClass,
    rows,
  );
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
      // Professor só de turma externa também entra: o relatório inclui a
      // chamada externa dele, mesmo sem turma interna no escopo.
      if (offerId) {
        if (!(await canManageCourseOffer(user, offerId))) {
          return NextResponse.json({ error: "Acesso restrito às turmas atribuídas ao professor." }, { status: 403 });
        }
        offerScope = [offerId];
      } else {
        offerScope = await getManagedOfferIds(user.user.id);
      }
    } else if (offerId) {
      offerScope = [offerId];
    }

    const rows = offerScope && offerScope.length === 0 ? [] : await db.select({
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

    const [offerPolicies, coursePolicies, externalRecords] = await Promise.all([
      getExcusedAttendancePolicies("offer", rows.map((row) => row.offerId)),
      getExcusedAttendancePolicies("course", rows.map((row) => row.courseId)),
      getExternalReportRecords(user, offerId),
    ]);
    const internalRecords = rows.map((row) => ({
      ...decodeAttendanceFromStorage(row),
      source: "internal" as const,
      externalClassId: null,
      excusedPolicy: (row.offerId ? offerPolicies.get(row.offerId) : undefined)
        ?? (row.courseId ? coursePolicies.get(row.courseId) : undefined)
        ?? DEFAULT_EXCUSED_ATTENDANCE_POLICY,
    }));
    const records = [...internalRecords, ...externalRecords]
      .sort((a, b) => String(a.scheduledAt).localeCompare(String(b.scheduledAt))
        || (a.studentName || "").localeCompare(b.studentName || ""));
    return NextResponse.json({ records });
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

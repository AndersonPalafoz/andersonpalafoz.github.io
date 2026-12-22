import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  activities,
  courseOfferAttendance,
  courseOfferStudents,
  directMessages,
  externalClassAttendance,
  externalClassGrades,
  externalStudents,
  speakingAttempts,
  userActivityProgress,
} from "@/drizzle/schema";
import { findStudentRecord, loadStudentRecords } from "@/lib/student-record-server";
import {
  normalizeAttendanceStatus,
  normalizeImportDate,
  parseStudentRecordKey,
} from "@/lib/student-record";
import { canManageCourse, canManageCourseOffer, canManageExternalClass } from "@/lib/admin-auth";
import { resolveAndAuthorizeAcademicContext } from "@/lib/academic-context";
import { recordManualPayment } from "@/lib/course-context-server";
import { isAdminRole } from "@/lib/role-capabilities";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };

/** Ficha única do aluno (página única): tudo agregado, sem duplicar. */
export async function GET(request: NextRequest) {
  try {
    const key = request.nextUrl.searchParams.get("key") ?? "";
    if (!parseStudentRecordKey(key)) {
      return NextResponse.json({ error: "Identificador de aluno inválido." }, { status: 400 });
    }
    const loaded = await findStudentRecord(key);
    if (!loaded) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
    if (!loaded.record) {
      return NextResponse.json(
        { error: "Aluno não encontrado no seu alcance de turmas." },
        { status: 404 },
      );
    }
    return NextResponse.json({ record: loaded.record, turmas: loaded.turmas }, { headers: noStore });
  } catch (error) {
    console.error("Erro ao carregar ficha do aluno:", error);
    return NextResponse.json({ error: "Não foi possível carregar a ficha." }, { status: 500 });
  }
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

/**
 * Ações da ficha. Comunicação é registro/mensagem INTERNA (directMessages)
 * sem disparar e-mail; WhatsApp é só link na tela. Correção escrita grava
 * feedback em texto e só grava nota se o professor digitar uma — nunca
 * nota falsa/sorteada.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const action = cleanText(body.action, 40);
    const loaded = await loadStudentRecords();
    if (!loaded) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
    const { session, records } = loaded;
    const actorId = session.user.id!;

    const recordFor = (key: unknown) => {
      const parsed = parseStudentRecordKey(cleanText(key, 60));
      if (!parsed) return null;
      return (
        records.find(
          (candidate) =>
            candidate.key === cleanText(key, 60) ||
            (parsed.kind === "user" && candidate.userId === parsed.id) ||
            (parsed.kind === "external" && candidate.externalStudentIds.includes(parsed.id)) ||
            (parsed.kind === "offer-student" && candidate.courseOfferStudentIds.includes(parsed.id)),
        ) ?? null
      );
    };

    if (action === "message") {
      const record = recordFor(body.key);
      if (!record) return NextResponse.json({ error: "Aluno fora do seu alcance." }, { status: 404 });
      if (!record.userId) {
        return NextResponse.json(
          { error: "Este aluno não tem conta no site; use o link de WhatsApp da ficha. Nada foi enviado." },
          { status: 409 },
        );
      }
      const subject = cleanText(body.subject, 200) || "Mensagem do professor";
      const text = cleanText(body.body, 5000);
      if (text.length < 2) return NextResponse.json({ error: "Escreva a mensagem." }, { status: 400 });
      const [inserted] = await db
        .insert(directMessages)
        .values({ senderId: actorId, receiverId: record.userId, subject, body: text, isRead: false })
        .returning({ id: directMessages.id });
      return NextResponse.json(
        { success: true, messageId: inserted.id, detail: "Mensagem interna registrada na ficha. Nenhum e-mail foi enviado." },
        { headers: noStore },
      );
    }

    if (action === "class-message") {
      const access = await resolveAndAuthorizeAcademicContext(
        session,
        { offerId: body.offerId as string | number | null, classId: body.classId as string | number | null },
        "manage",
      );
      if (!access.allowed) return NextResponse.json({ error: "Turma fora do seu alcance." }, { status: 403 });
      const subject = cleanText(body.subject, 200) || "Mensagem para a turma";
      const text = cleanText(body.body, 5000);
      if (text.length < 2) return NextResponse.json({ error: "Escreva a mensagem." }, { status: 400 });

      const recipientIds = new Set<number>();
      let withoutAccount = 0;
      if (access.context.offerId) {
        const students = await db.query.courseOfferStudents.findMany({
          where: eq(courseOfferStudents.offerId, access.context.offerId),
        });
        for (const student of students) {
          if (student.userId) recipientIds.add(student.userId);
          else withoutAccount++;
        }
      } else if (access.context.classId) {
        const students = await db.query.externalStudents.findMany({
          where: eq(externalStudents.externalClassId, access.context.classId),
        });
        for (const student of students) {
          if (student.userId) recipientIds.add(student.userId);
          else withoutAccount++;
        }
      }
      recipientIds.delete(actorId);
      for (const receiverId of recipientIds) {
        await db.insert(directMessages).values({ senderId: actorId, receiverId, subject, body: text, isRead: false });
      }
      return NextResponse.json(
        {
          success: true,
          internalRecipients: recipientIds.size,
          withoutAccount,
          detail: "Mensagem interna registrada para quem tem conta. Nenhum e-mail foi enviado.",
        },
        { headers: noStore },
      );
    }

    if (action === "attendance") {
      const record = recordFor(body.key);
      if (!record) return NextResponse.json({ error: "Aluno fora do seu alcance." }, { status: 404 });
      const date = normalizeImportDate(cleanText(body.date, 20));
      const status = normalizeAttendanceStatus(cleanText(body.status, 20));
      if (!date || !status) return NextResponse.json({ error: "Informe data válida e status de presença." }, { status: 400 });
      const offerId = Number(body.offerId) || null;
      const classId = Number(body.classId) || null;
      const enrollment = record.enrollments.find(
        (candidate) => (offerId && candidate.offerId === offerId) || (classId && candidate.classId === classId && !candidate.offerId),
      );
      if (!enrollment) return NextResponse.json({ error: "Matrícula não encontrada nesta ficha." }, { status: 404 });

      if (enrollment.offerId && enrollment.courseOfferStudentId) {
        if (!(await canManageCourseOffer(session, enrollment.offerId))) {
          return NextResponse.json({ error: "Sem permissão nesta oferta." }, { status: 403 });
        }
        const existing = await db.query.courseOfferAttendance.findFirst({
          where: and(eq(courseOfferAttendance.offerId, enrollment.offerId), eq(courseOfferAttendance.date, date)),
        });
        let map: Record<string, string> = {};
        try {
          map = existing ? (JSON.parse(existing.attendanceData) as Record<string, string>) : {};
        } catch {
          map = {};
        }
        map[String(enrollment.courseOfferStudentId)] = status;
        if (existing) {
          await db.update(courseOfferAttendance).set({ attendanceData: JSON.stringify(map), updatedAt: new Date() }).where(eq(courseOfferAttendance.id, existing.id));
        } else {
          await db.insert(courseOfferAttendance).values({ offerId: enrollment.offerId, date, attendanceData: JSON.stringify(map) });
        }
      } else if (enrollment.classId && enrollment.externalStudentId) {
        if (!(await canManageExternalClass(session, enrollment.classId))) {
          return NextResponse.json({ error: "Sem permissão nesta turma." }, { status: 403 });
        }
        const existing = await db.query.externalClassAttendance.findFirst({
          where: and(eq(externalClassAttendance.externalClassId, enrollment.classId), eq(externalClassAttendance.date, date)),
        });
        let map: Record<string, string> = {};
        try {
          map = existing ? (JSON.parse(existing.attendanceData) as Record<string, string>) : {};
        } catch {
          map = {};
        }
        map[String(enrollment.externalStudentId)] = status;
        if (existing) {
          await db.update(externalClassAttendance).set({ attendanceData: JSON.stringify(map) }).where(eq(externalClassAttendance.id, existing.id));
        } else {
          await db.insert(externalClassAttendance).values({ externalClassId: enrollment.classId, date, attendanceData: JSON.stringify(map) });
        }
      } else {
        return NextResponse.json(
          { error: "Esta matrícula não tem chamada por turma/oferta; use a chamada da turma." },
          { status: 409 },
        );
      }
      return NextResponse.json({ success: true, detail: "Presença registrada na ficha." }, { headers: noStore });
    }

    if (action === "grade") {
      const record = recordFor(body.key);
      if (!record) return NextResponse.json({ error: "Aluno fora do seu alcance." }, { status: 404 });
      const offerId = Number(body.offerId) || null;
      const classId = Number(body.classId) || null;
      const enrollment = record.enrollments.find(
        (candidate) => (offerId && candidate.offerId === offerId) || (classId && candidate.classId === classId),
      );
      if (!enrollment) return NextResponse.json({ error: "Matrícula não encontrada nesta ficha." }, { status: 404 });
      const title = cleanText(body.assessmentTitle, 180);
      const score = Number(String(body.score ?? "").replace(",", "."));
      const maxScore = Number(String(body.maxScore ?? "10").replace(",", "."));
      if (!title || !Number.isFinite(score) || !Number.isFinite(maxScore) || maxScore <= 0 || score < 0 || score > maxScore) {
        return NextResponse.json({ error: "Informe avaliação e nota válida entre 0 e a nota máxima." }, { status: 400 });
      }
      const externalClassId = enrollment.classId;
      const externalStudentId = enrollment.externalStudentId;
      if (!externalClassId || !externalStudentId) {
        return NextResponse.json(
          {
            error:
              "Nota de avaliação formal exige vínculo com turma externa (onde o boletim já vive). Para curso interno, corrija a tarefa na ficha ou use o boletim existente. Nada foi gravado.",
          },
          { status: 409 },
        );
      }
      if (!(await canManageExternalClass(session, externalClassId))) {
        return NextResponse.json({ error: "Sem permissão nesta turma." }, { status: 403 });
      }
      const rawDate = cleanText(body.assessmentDate, 20);
      const [grade] = await db
        .insert(externalClassGrades)
        .values({
          externalClassId,
          studentId: externalStudentId,
          offerId: enrollment.offerId,
          courseOfferStudentId: enrollment.courseOfferStudentId,
          assessmentTitle: title,
          assessmentType: cleanText(body.assessmentType, 32) || "custom",
          score: String(score),
          maxScore: String(maxScore),
          assessmentDate: rawDate ? normalizeImportDate(rawDate) : null,
          feedback: cleanText(body.feedback, 2000) || null,
        })
        .returning({ id: externalClassGrades.id });
      return NextResponse.json({ success: true, gradeId: grade.id, detail: "Nota registrada no boletim da ficha." }, { headers: noStore });
    }

    if (action === "task-feedback") {
      const progressId = Number(body.progressId);
      const feedback = cleanText(body.feedback, 5000);
      if (!Number.isInteger(progressId) || progressId <= 0 || feedback.length < 2) {
        return NextResponse.json({ error: "Informe a tarefa e o feedback escrito." }, { status: 400 });
      }
      const progress = await db.query.userActivityProgress.findFirst({ where: eq(userActivityProgress.id, progressId) });
      if (!progress) return NextResponse.json({ error: "Entrega não encontrada." }, { status: 404 });
      const record = records.find((candidate) => candidate.userId === progress.userId);
      if (!record) return NextResponse.json({ error: "Aluno fora do seu alcance." }, { status: 403 });
      const activity = await db.query.activities.findFirst({ where: eq(activities.id, progress.activityId) });
      if (!activity) return NextResponse.json({ error: "Atividade não encontrada." }, { status: 404 });
      const allowed =
        (activity.offerId ? await canManageCourseOffer(session, activity.offerId) : false) ||
        (await canManageCourse(session, activity.courseId));
      if (!allowed) return NextResponse.json({ error: "Sem permissão para corrigir esta tarefa." }, { status: 403 });

      const hasScore = body.score !== undefined && body.score !== null && String(body.score).trim() !== "";
      const score = hasScore ? Number(String(body.score).replace(",", ".")) : null;
      if (hasScore && (!Number.isFinite(score) || score! < 0 || score! > 100)) {
        return NextResponse.json({ error: "Nota, quando informada, deve ficar entre 0 e 100." }, { status: 400 });
      }
      await db
        .update(userActivityProgress)
        .set({
          teacherFeedback: feedback,
          ...(hasScore ? { score: Math.round(score!) } : {}),
          status: "completed",
          completedAt: new Date(),
        })
        .where(eq(userActivityProgress.id, progressId));
      return NextResponse.json(
        { success: true, detail: hasScore ? "Correção e nota registradas." : "Correção registrada sem nota (nenhuma nota foi inventada)." },
        { headers: noStore },
      );
    }

    if (action === "speaking-feedback") {
      const attemptId = Number(body.attemptId);
      const feedback = cleanText(body.feedback, 5000);
      if (!Number.isInteger(attemptId) || attemptId <= 0 || feedback.length < 2) {
        return NextResponse.json({ error: "Informe a tentativa e o feedback escrito." }, { status: 400 });
      }
      const attempt = await db.query.speakingAttempts.findFirst({ where: eq(speakingAttempts.id, attemptId) });
      if (!attempt) return NextResponse.json({ error: "Tentativa não encontrada." }, { status: 404 });
      const record = records.find((candidate) => candidate.userId === attempt.userId);
      if (!record) return NextResponse.json({ error: "Aluno fora do seu alcance." }, { status: 403 });
      const activity = await db.query.activities.findFirst({ where: eq(activities.id, attempt.activityId) });
      if (!activity) return NextResponse.json({ error: "Atividade não encontrada." }, { status: 404 });
      const allowed =
        (activity.offerId ? await canManageCourseOffer(session, activity.offerId) : false) ||
        (await canManageCourse(session, activity.courseId));
      if (!allowed) return NextResponse.json({ error: "Sem permissão para avaliar este speaking." }, { status: 403 });
      await db.update(speakingAttempts).set({ teacherFeedback: feedback }).where(eq(speakingAttempts.id, attemptId));
      return NextResponse.json(
        { success: true, detail: "Feedback de speaking registrado em texto, sem nota inventada. Áudio do professor segue na tela de progresso/speaking." },
        { headers: noStore },
      );
    }

    if (action === "note") {
      const record = recordFor(body.key);
      if (!record) return NextResponse.json({ error: "Aluno fora do seu alcance." }, { status: 404 });
      const notes = cleanText(body.notes, 5000);
      const offerId = Number(body.offerId) || null;
      const classId = Number(body.classId) || null;
      const enrollment = record.enrollments.find(
        (candidate) => (offerId && candidate.offerId === offerId) || (classId && candidate.classId === classId && !candidate.offerId),
      );
      if (!enrollment) return NextResponse.json({ error: "Matrícula não encontrada nesta ficha." }, { status: 404 });
      if (enrollment.offerId && enrollment.courseOfferStudentId) {
        if (!(await canManageCourseOffer(session, enrollment.offerId))) return NextResponse.json({ error: "Sem permissão nesta oferta." }, { status: 403 });
        await db.update(courseOfferStudents).set({ notes: notes || null, updatedAt: new Date() }).where(eq(courseOfferStudents.id, enrollment.courseOfferStudentId));
      } else if (enrollment.classId && enrollment.externalStudentId) {
        if (!(await canManageExternalClass(session, enrollment.classId))) return NextResponse.json({ error: "Sem permissão nesta turma." }, { status: 403 });
        await db.update(externalStudents).set({ notes: notes || null, updatedAt: new Date() }).where(eq(externalStudents.id, enrollment.externalStudentId));
      } else {
        return NextResponse.json({ error: "Esta matrícula não guarda anotação própria." }, { status: 409 });
      }
      return NextResponse.json({ success: true, detail: "Anotação registrada na ficha." }, { headers: noStore });
    }

    if (action === "manual-payment") {
      const record = recordFor(body.key);
      if (!record) return NextResponse.json({ error: "Aluno fora do seu alcance." }, { status: 404 });
      const offerId = Number(body.offerId) || null;
      const classId = Number(body.classId) || null;
      const courseId = Number(body.courseId) || null;
      const enrollment = record.enrollments.find(
        (candidate) =>
          (offerId && candidate.offerId === offerId) ||
          (classId && candidate.classId === classId && !candidate.offerId) ||
          (courseId && candidate.courseId === courseId && !candidate.offerId && !candidate.classId),
      );
      if (!enrollment) return NextResponse.json({ error: "Matrícula não encontrada nesta ficha." }, { status: 404 });
      if (enrollment.context.context === "institucional" || enrollment.context.id === "experimental") {
        return NextResponse.json(
          { error: "Este contexto não tem cobrança pelo site; nenhum pagamento foi registrado." },
          { status: 409 },
        );
      }
      const amountText = String(body.amount ?? "").trim();
      const amount = Number(
        amountText.includes(",") ? amountText.replace(/\./g, "").replace(",", ".") : amountText,
      );
      const paidDate = normalizeImportDate(cleanText(body.paidAt, 20));
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100000 || !paidDate) {
        return NextResponse.json({ error: "Informe valor do Pix maior que zero e data válida." }, { status: 400 });
      }
      const paidAt = new Date(`${paidDate}T12:00:00`);
      if (paidAt.getTime() > Date.now() + 86_400_000) {
        return NextResponse.json({ error: "A data do Pix não pode estar no futuro." }, { status: 400 });
      }
      // Permissão no mesmo alcance da matrícula.
      let allowed = isAdminRole(session.user.role);
      if (!allowed && enrollment.offerId) allowed = await canManageCourseOffer(session, enrollment.offerId);
      if (!allowed && enrollment.classId) allowed = await canManageExternalClass(session, enrollment.classId);
      if (!allowed && enrollment.courseId) allowed = await canManageCourse(session, enrollment.courseId);
      if (!allowed) return NextResponse.json({ error: "Sem permissão nesta matrícula." }, { status: 403 });

      const paymentId = await recordManualPayment({
        userId: record.userId,
        courseOfferStudentId: enrollment.courseOfferStudentId,
        externalStudentId: enrollment.externalStudentId,
        courseId: enrollment.courseId,
        offerId: enrollment.offerId,
        externalClassId: enrollment.offerId ? null : enrollment.classId,
        contextId: enrollment.context.id,
        amount,
        paidAt,
        note: cleanText(body.note, 500) || null,
        recordedBy: actorId,
      });
      if (!paymentId) {
        return NextResponse.json(
          { error: "Não foi possível registrar o Pix agora. Nada foi gravado; tente de novo em instantes." },
          { status: 503 },
        );
      }
      return NextResponse.json(
        {
          success: true,
          paymentId,
          detail: `Pix de ${amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} registrado na ficha.`,
        },
        { headers: noStore },
      );
    }

    return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
  } catch (error) {
    console.error("Erro em ação da ficha do aluno:", error);
    return NextResponse.json({ error: "Não foi possível concluir a ação." }, { status: 500 });
  }
}

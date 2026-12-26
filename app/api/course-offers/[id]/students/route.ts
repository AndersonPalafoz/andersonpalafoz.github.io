import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { courseOffers, courseOfferStudents, externalStudents, users } from "@/drizzle/schema";
import { mirrorEnrollmentStatus, normalizeEnrollmentStatus } from "@/lib/enrollment-sync";
import { ensureEnrollmentCancelledStatus } from "@/lib/enrollment-status-schema";
import { db } from "@/lib/db";
import { canManageCourseOffer, canManageExternalClass, requireTeacherOrAdmin } from "@/lib/admin-auth";
import {
  canLinkExternalStudentToOffer,
  isLinkableStudentAccount,
  linkIdentityMatches,
  normalizeOfferStudentStatus,
} from "@/lib/student-link-validation";

type RouteContext = { params: Promise<{ id: string }> };

async function getOfferId(context: RouteContext) {
  const { id } = await context.params;
  const offerId = Number(id);
  return Number.isInteger(offerId) && offerId > 0 ? offerId : null;
}

async function currentUser(session: Awaited<ReturnType<typeof requireTeacherOrAdmin>>) {
  const email = session?.user.email?.toLowerCase();
  return email ? db.query.users.findFirst({ where: eq(users.email, email) }) : undefined;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const offerId = await getOfferId(context);
  if (!offerId) return NextResponse.json({ error: "ID de oferta inválido." }, { status: 400 });
  if (!await canManageCourseOffer(session, offerId)) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const students = await db.query.courseOfferStudents.findMany({ where: eq(courseOfferStudents.offerId, offerId) });
  return NextResponse.json({ students });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const offerId = await getOfferId(context);
  if (!offerId) return NextResponse.json({ error: "ID de oferta inválido." }, { status: 400 });
  if (!await canManageCourseOffer(session, offerId)) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const userId = body.userId ? Number(body.userId) : null;
  const externalStudentId = body.externalStudentId ? Number(body.externalStudentId) : null;
  if ((!userId || !Number.isInteger(userId)) && (!externalStudentId || !Number.isInteger(externalStudentId))) {
    return NextResponse.json({ error: "Informe userId ou externalStudentId." }, { status: 400 });
  }

  const linkedUser = userId ? await db.query.users.findFirst({ where: eq(users.id, userId) }) : undefined;
  const linkedExternalStudent = externalStudentId ? await db.query.externalStudents.findFirst({ where: eq(externalStudents.id, externalStudentId) }) : undefined;
  if (userId && !linkedUser) return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  if (externalStudentId && !linkedExternalStudent) return NextResponse.json({ error: "Aluno externo não encontrado." }, { status: 404 });

  // Validação do alvo (auditoria 26/12/2026): gerenciar a oferta não
  // autoriza vincular conta/aluno externo arbitrários.
  if (linkedUser && !isLinkableStudentAccount(linkedUser)) {
    return NextResponse.json({ error: "Só é possível vincular uma conta de aluno aprovada e ativa." }, { status: 400 });
  }
  const offer = await db.query.courseOffers.findFirst({ where: eq(courseOffers.id, offerId) });
  if (!offer) return NextResponse.json({ error: "Oferta não encontrada." }, { status: 404 });
  if (linkedExternalStudent) {
    const managesStudentClass =
      linkedExternalStudent.externalClassId === offer.sourceExternalClassId
        ? true
        : await canManageExternalClass(session, linkedExternalStudent.externalClassId);
    if (!canLinkExternalStudentToOffer({
      externalStudentClassId: linkedExternalStudent.externalClassId,
      offerSourceExternalClassId: offer.sourceExternalClassId,
      managesExternalStudentClass: managesStudentClass,
    })) {
      return NextResponse.json({ error: "Aluno externo não encontrado." }, { status: 404 });
    }
    // Conta e aluno externo informados juntos precisam ser a mesma pessoa.
    if (linkedUser && linkedExternalStudent.userId && linkedExternalStudent.userId !== linkedUser.id) {
      return NextResponse.json({ error: "A conta informada não corresponde a este aluno externo." }, { status: 400 });
    }
  }
  const providedName = typeof body.name === "string" ? body.name.trim() : "";
  const providedEmail = typeof body.email === "string" ? body.email.trim() : "";
  if (linkedUser && !linkIdentityMatches({
    providedName: providedName || null,
    providedEmail: providedEmail || null,
    targetNames: [linkedUser.name, linkedUser.socialName],
    targetEmail: linkedUser.email,
  })) {
    return NextResponse.json({ error: "Nome ou e-mail não correspondem à conta informada." }, { status: 400 });
  }
  if (linkedExternalStudent && !linkIdentityMatches({
    providedName: providedName || null,
    providedEmail: providedEmail || null,
    targetNames: [linkedExternalStudent.name, linkedExternalStudent.socialName],
    targetEmail: linkedExternalStudent.email,
  })) {
    return NextResponse.json({ error: "Nome ou e-mail não correspondem ao aluno externo informado." }, { status: 400 });
  }
  const status = body.status === undefined ? "active" : normalizeOfferStudentStatus(body.status);
  if (!status) return NextResponse.json({ error: "Status de matrícula inválido." }, { status: 400 });

  const name = String(body.name ?? linkedExternalStudent?.name ?? linkedUser?.name ?? "").trim();
  if (!name || name.length > 180) return NextResponse.json({ error: "O nome do aluno é obrigatório." }, { status: 400 });
  const [student] = await db.insert(courseOfferStudents).values({
    offerId,
    userId,
    externalStudentId,
    name,
    socialName: body.socialName ? String(body.socialName).trim() : linkedExternalStudent?.socialName ?? null,
    email: body.email ? String(body.email).trim() : linkedExternalStudent?.email ?? linkedUser?.email ?? null,
    studentIdNumber: body.studentIdNumber ? String(body.studentIdNumber).trim() : linkedExternalStudent?.studentIdNumber ?? null,
    status,
    notes: body.notes ? String(body.notes).trim() : null,
  }).onConflictDoNothing().returning();
  if (!student) return NextResponse.json({ error: "Aluno já está matriculado nesta oferta." }, { status: 409 });
  return NextResponse.json({ student }, { status: 201 });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const offerId = await getOfferId(context);
  if (!offerId) return NextResponse.json({ error: "ID de oferta inválido." }, { status: 400 });
  if (!await canManageCourseOffer(session, offerId)) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const studentId = Number(body.studentId);
  if (!Number.isInteger(studentId) || studentId <= 0) return NextResponse.json({ error: "studentId inválido." }, { status: 400 });
  const payload = Object.fromEntries(Object.entries(body).filter(([key]) => ["status", "notes", "name", "socialName", "email", "studentIdNumber"].includes(key)));
  // Status fora da allowlist não é gravado como texto livre; campos de
  // texto têm tipo e teto conferidos antes de ir ao banco.
  if (payload.status !== undefined) {
    const normalizedStatus = normalizeOfferStudentStatus(payload.status);
    if (!normalizedStatus) return NextResponse.json({ error: "Status de matrícula inválido." }, { status: 400 });
    payload.status = normalizedStatus;
  }
  const FIELD_CAPS = { name: 180, socialName: 160, email: 320, studentIdNumber: 64, notes: 2000 } as const;
  for (const [field, cap] of Object.entries(FIELD_CAPS)) {
    const value = payload[field];
    if (value !== undefined && value !== null && (typeof value !== "string" || value.length > cap)) {
      return NextResponse.json({ error: `Campo ${field} inválido.` }, { status: 400 });
    }
  }
  const syncStatus = normalizeEnrollmentStatus(payload.status);
  if (syncStatus === "cancelled") await ensureEnrollmentCancelledStatus();
  const student = await db.transaction(async (tx) => {
    const [updated] = await tx.update(courseOfferStudents)
      .set({
        ...payload,
        ...(syncStatus ? { completedAt: syncStatus === "completed" ? new Date() : null } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(courseOfferStudents.id, studentId), eq(courseOfferStudents.offerId, offerId)))
      .returning();
    if (updated && syncStatus && updated.userId) {
      const offer = await tx.query.courseOffers.findFirst({ where: eq(courseOffers.id, offerId) });
      if (offer) await mirrorEnrollmentStatus(tx, { userId: updated.userId, courseId: offer.courseId, status: syncStatus });
    }
    return updated;
  });
  if (!student) return NextResponse.json({ error: "Matrícula não encontrada." }, { status: 404 });
  return NextResponse.json({ student });
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const offerId = await getOfferId(context);
  if (!offerId) return NextResponse.json({ error: "ID de oferta inválido." }, { status: 400 });
  if (!await canManageCourseOffer(session, offerId)) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const studentId = Number(new URL(request.url).searchParams.get("studentId") ?? body.studentId);
  if (!Number.isInteger(studentId) || studentId <= 0) return NextResponse.json({ error: "studentId inválido." }, { status: 400 });
  await ensureEnrollmentCancelledStatus();
  // Desvincular preserva o histórico: cancela a matrícula da turma e
  // espelha na matrícula do curso. Apagar a linha deixava a matrícula
  // legada ativa e a exclusão definitiva do curso seguia bloqueada.
  const student = await db.transaction(async (tx) => {
    const [updated] = await tx.update(courseOfferStudents)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(and(eq(courseOfferStudents.id, studentId), eq(courseOfferStudents.offerId, offerId)))
      .returning();
    if (updated?.userId) {
      const offer = await tx.query.courseOffers.findFirst({ where: eq(courseOffers.id, offerId) });
      if (offer) await mirrorEnrollmentStatus(tx, { userId: updated.userId, courseId: offer.courseId, status: "cancelled" });
    }
    return updated;
  });
  if (!student) return NextResponse.json({ error: "Matrícula não encontrada." }, { status: 404 });
  return NextResponse.json({ student, message: "Aluno desvinculado da turma com sucesso." });
}

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  courseOffers,
  courseOfferStudents,
  courseOfferTeacherAssignments,
  directMessages,
  externalClasses,
  externalClassTeacherAssignments,
  externalStudents,
  users,
} from "@/drizzle/schema";
import { and, eq, inArray, isNull, ne, or, desc } from "drizzle-orm";
import { sendEmailNotification } from "@/lib/email";
import { requireApprovedUser } from "@/lib/admin-auth";
import { readLimitedJsonObject } from "@/lib/api-body";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { isAdminRole, isTeacherOrAdminRole } from "@/lib/role-capabilities";

const MAX_BODY_BYTES = 32_768;
const MAX_SUBJECT_LENGTH = 200;
const MAX_MESSAGE_LENGTH = 5_000;
const MESSAGES_PER_HOUR = 20;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type MessageParty = { id: number; role: string; teacherId: number | null };

async function offerIdsOf(userId: number): Promise<number[]> {
  const rows = await db
    .select({ offerId: courseOfferStudents.offerId })
    .from(courseOfferStudents)
    .where(and(eq(courseOfferStudents.userId, userId), ne(courseOfferStudents.status, "cancelled")));
  return rows.map((row) => row.offerId);
}

async function externalClassIdsOf(userId: number): Promise<number[]> {
  const rows = await db
    .select({ classId: externalStudents.externalClassId })
    .from(externalStudents)
    .where(and(eq(externalStudents.userId, userId), ne(externalStudents.status, "inactive")));
  return rows.map((row) => row.classId);
}

/** Ofertas/turmas que o professor gerencia (dono ou atribuído, não excluídas). */
async function managedIdsOf(teacherId: number): Promise<{ offerIds: number[]; classIds: number[] }> {
  const [ownedOffers, assignedOffers, ownedClasses, assignedClasses] = await Promise.all([
    db
      .select({ id: courseOffers.id })
      .from(courseOffers)
      .where(and(eq(courseOffers.ownerTeacherId, teacherId), isNull(courseOffers.deletedAt))),
    db
      .select({ offerId: courseOfferTeacherAssignments.offerId })
      .from(courseOfferTeacherAssignments)
      .where(eq(courseOfferTeacherAssignments.teacherId, teacherId)),
    db
      .select({ id: externalClasses.id })
      .from(externalClasses)
      .where(and(eq(externalClasses.teacherId, teacherId), isNull(externalClasses.deletedAt))),
    db
      .select({ classId: externalClassTeacherAssignments.externalClassId })
      .from(externalClassTeacherAssignments)
      .where(eq(externalClassTeacherAssignments.teacherId, teacherId)),
  ]);
  return {
    offerIds: [...ownedOffers.map((row) => row.id), ...assignedOffers.map((row) => row.offerId)],
    classIds: [...ownedClasses.map((row) => row.id), ...assignedClasses.map((row) => row.classId)],
  };
}

/**
 * Vínculo de turma entre remetente e destinatário: responsável direto
 * (`teacherId`), mesma oferta/turma externa ativa, ou professor
 * dono/atribuído da oferta/turma do aluno (nos dois sentidos).
 */
async function hasMessageBond(sender: MessageParty, recipient: MessageParty): Promise<boolean> {
  if (recipient.teacherId === sender.id || sender.teacherId === recipient.id) return true;

  const [senderOffers, recipientOffers, senderClasses, recipientClasses] = await Promise.all([
    offerIdsOf(sender.id),
    offerIdsOf(recipient.id),
    externalClassIdsOf(sender.id),
    externalClassIdsOf(recipient.id),
  ]);
  const recipientOfferSet = new Set(recipientOffers);
  const recipientClassSet = new Set(recipientClasses);
  const sharedOfferIds = senderOffers.filter((id) => recipientOfferSet.has(id));
  const sharedClassIds = senderClasses.filter((id) => recipientClassSet.has(id));
  if (sharedOfferIds.length) {
    const [live] = await db
      .select({ id: courseOffers.id })
      .from(courseOffers)
      .where(and(inArray(courseOffers.id, sharedOfferIds), isNull(courseOffers.deletedAt)))
      .limit(1);
    if (live) return true;
  }
  if (sharedClassIds.length) {
    const [live] = await db
      .select({ id: externalClasses.id })
      .from(externalClasses)
      .where(and(inArray(externalClasses.id, sharedClassIds), isNull(externalClasses.deletedAt)))
      .limit(1);
    if (live) return true;
  }

  if (sender.role === "professor") {
    const managed = await managedIdsOf(sender.id);
    if (recipientOffers.some((id) => managed.offerIds.includes(id))) return true;
    if (recipientClasses.some((id) => managed.classIds.includes(id))) return true;
  }
  if (recipient.role === "professor") {
    const managed = await managedIdsOf(recipient.id);
    if (senderOffers.some((id) => managed.offerIds.includes(id))) return true;
    if (senderClasses.some((id) => managed.classIds.includes(id))) return true;
  }
  return false;
}

export async function GET(_req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const userId = auth.user.id;
    const messages = await db.query.directMessages.findMany({
      where: or(
        eq(directMessages.senderId, userId),
        eq(directMessages.receiverId, userId)
      ),
      orderBy: desc(directMessages.createdAt),
    });

    return NextResponse.json({ success: true, messages });
  } catch (error) {
    console.error("Erro ao buscar mensagens diretas:", error);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const sender = auth.user;

    const parsed = await readLimitedJsonObject(req, MAX_BODY_BYTES, {
      tooLarge: "A mensagem excede o tamanho permitido.",
      invalid: "Formato de mensagem inválido.",
    });
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    }
    const receiverId = Number(parsed.value.receiverId);
    const subject = typeof parsed.value.subject === "string" ? parsed.value.subject.trim() : "";
    const body = typeof parsed.value.body === "string" ? parsed.value.body.trim() : "";

    if (
      !Number.isInteger(receiverId) ||
      receiverId <= 0 ||
      receiverId === sender.id ||
      !subject ||
      subject.length > MAX_SUBJECT_LENGTH ||
      body.length < 5 ||
      body.length > MAX_MESSAGE_LENGTH
    ) {
      return NextResponse.json(
        {
          error: `Destinatário, assunto (até ${MAX_SUBJECT_LENGTH} caracteres) e corpo da mensagem (de 5 a ${MAX_MESSAGE_LENGTH.toLocaleString("pt-BR")} caracteres) são obrigatórios.`,
        },
        { status: 400 }
      );
    }

    if (!(await allowLimitedRequest("direct-message-user", String(sender.id), MESSAGES_PER_HOUR))) {
      return NextResponse.json(
        { error: "Limite de mensagens atingido. Tente novamente mais tarde." },
        { status: 429 }
      );
    }

    const recipient = await db.query.users.findFirst({
      where: eq(users.id, receiverId),
    });

    if (!recipient || recipient.deletedAt || recipient.approvalStatus !== "approved") {
      return NextResponse.json({ error: "Destinatário não encontrado" }, { status: 404 });
    }

    // Destinatário restrito (A3): administração escreve para qualquer
    // conta aprovada; os demais só para professor/administração ou para
    // quem tem vínculo de turma com o remetente — nunca aluno arbitrário.
    const allowed =
      isAdminRole(sender.role) ||
      isTeacherOrAdminRole(recipient.role) ||
      (await hasMessageBond(sender, recipient));
    if (!allowed) {
      return NextResponse.json(
        { error: "Você só pode enviar mensagem para professor, administração ou colega da sua turma." },
        { status: 403 }
      );
    }

    const [inserted] = await db.insert(directMessages).values({
      senderId: sender.id,
      receiverId,
      subject,
      body,
      isRead: false,
    }).returning();

    // Notificação por e-mail: só aviso, sem o corpo da mensagem (o texto
    // fica na plataforma) e com todo campo do usuário escapado.
    if (recipient.email) {
      const senderName = (sender.name || "Usuário").replace(/[\r\n]+/g, " ").trim();
      await sendEmailNotification({
        to: recipient.email,
        subject: `[Anderson Palafoz] Nova mensagem de ${senderName}`,
        htmlContent: `
          <div style="font-family: Arial, sans-serif; color: #1f1f1f; padding: 20px; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px;">
            <h2 style="color: #dc2626; margin-top: 0;">Nova Mensagem Direta</h2>
            <p><strong>De:</strong> ${escapeHtml(senderName)} (${escapeHtml(sender.email ?? "")})</p>
            <p><strong>Assunto:</strong> ${escapeHtml(subject)}</p>
            <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 16px 0;" />
            <p style="line-height: 1.6;">Você recebeu uma nova mensagem na plataforma. Por segurança, o texto não vai neste e-mail: <a href="https://andersonpalafoz.vercel.app/dashboard">acesse a plataforma Anderson Palafoz</a> para ler e responder.</p>
          </div>
        `,
        textContent: `Nova mensagem direta de ${senderName} (${sender.email ?? ""}). Assunto: ${subject}. Acesse https://andersonpalafoz.vercel.app/dashboard para ler e responder.`,
      });
    }

    return NextResponse.json({ success: true, message: inserted });
  } catch (error) {
    console.error("Erro ao enviar mensagem direta:", error);
    return NextResponse.json({ error: "Erro interno ao enviar mensagem" }, { status: 500 });
  }
}

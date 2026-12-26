import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { and, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { teacherInvites, users } from "@/drizzle/schema";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";
import { ADMIN_AUDIT_ACTIONS, logAdminActivity } from "@/lib/admin-audit";
import {
  getEmailVerifiedAt,
  isAccountEmailVerified,
} from "@/lib/email-verification";
import {
  TEACHER_INVITE_TOKEN_PATTERN,
  ensureTeacherInviteSchema,
  hashTeacherInviteToken,
  isTeacherInviteTableMissing,
} from "@/lib/teacher-invite";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const INVALID = { error: "Convite inválido, expirado ou já utilizado. Peça um novo link à administração.", code: "invite_invalid" };

/**
 * Aceite do convite de professor. Exige sessão autenticada com o MESMO
 * e-mail convidado (conta nova via Google nasce pendente e o aceite a
 * aprova como professor). Papel mínimo: nunca concede admin; conta já
 * administrativa não consome o convite nem é rebaixada.
 */
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const sessionEmail = session?.user?.email?.trim().toLowerCase();
    if (!sessionEmail) {
      return NextResponse.json({ error: "Entre com o e-mail convidado para aceitar.", code: "login_required" }, { status: 401, headers: NO_STORE });
    }
    const ip = getRequestIp(request.headers);
    if (!(await allowLimitedRequest("teacher-invite-accept-ip", ip, 20))) {
      return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429, headers: NO_STORE });
    }
    const parsed = await readLimitedJsonObject(request, 4096);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
    const token = stringField(parsed.value, "token").trim();
    if (!TEACHER_INVITE_TOKEN_PATTERN.test(token)) {
      return NextResponse.json(INVALID, { status: 400, headers: NO_STORE });
    }
    const tokenHash = hashTeacherInviteToken(token);
    if (!(await allowLimitedRequest("teacher-invite-accept-token", tokenHash, 10))) {
      return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429, headers: NO_STORE });
    }
    if (!(await ensureTeacherInviteSchema())) {
      return NextResponse.json({ error: "Convites ainda não ativados. Tente novamente mais tarde.", code: "teacher_invite_table_missing" }, { status: 503, headers: NO_STORE });
    }

    const user = await db.query.users.findFirst({ where: eq(users.email, sessionEmail) });
    if (!user || user.deletedAt) {
      return NextResponse.json({ error: "Conta não encontrada para este e-mail.", code: "login_required" }, { status: 401, headers: NO_STORE });
    }
    // Pré-sequestro: conta de senha sem e-mail verificado não aceita
    // convite — quem criou a senha pode não ser o dono do e-mail. Entrar
    // com Google (que invalida a senha pré-criada) ou confirmar o link
    // enviado ao e-mail libera o aceite.
    if (!isAccountEmailVerified(user, await getEmailVerifiedAt(user.id))) {
      return NextResponse.json(
        { error: "Confirme seu e-mail antes de aceitar o convite: use o link enviado ao seu e-mail ou entre com o Google usando o e-mail convidado.", code: "email_unverified" },
        { status: 403, headers: NO_STORE },
      );
    }
    if (user.mustChangePassword) {
      return NextResponse.json({ error: "Defina sua senha pessoal em Primeiro acesso antes de aceitar o convite." }, { status: 403, headers: NO_STORE });
    }
    if (user.role === "admin" || user.role === "super_admin") {
      return NextResponse.json({ error: "Esta conta já é administrativa; o convite não foi consumido." }, { status: 409, headers: NO_STORE });
    }

    const invite = await db.query.teacherInvites.findFirst({
      where: eq(teacherInvites.tokenHash, tokenHash),
    });
    if (!invite || invite.acceptedAt || invite.revokedAt || invite.expiresAt.getTime() <= Date.now()) {
      return NextResponse.json(INVALID, { status: 400, headers: NO_STORE });
    }
    if (invite.email.trim().toLowerCase() !== sessionEmail) {
      return NextResponse.json(
        { error: "Este convite é para outro e-mail. Saia e entre com o e-mail convidado.", code: "invite_email_mismatch" },
        { status: 403, headers: NO_STORE },
      );
    }

    const alreadyTeacher = user.role === "professor" && user.approvalStatus === "approved";
    const accepted = await db.transaction(async (tx) => {
      // Consumo atômico: dois aceites simultâneos, só um vence.
      const [claimed] = await tx.update(teacherInvites)
        .set({ acceptedAt: new Date(), acceptedUserId: user.id })
        .where(and(
          eq(teacherInvites.tokenHash, tokenHash),
          sql`lower(${teacherInvites.email}) = ${sessionEmail}`,
          isNull(teacherInvites.acceptedAt),
          isNull(teacherInvites.revokedAt),
          gt(teacherInvites.expiresAt, sql`now()`),
        ))
        .returning({ id: teacherInvites.id, name: teacherInvites.name, invitedByEmail: teacherInvites.invitedByEmail });
      if (!claimed) return null;
      const [promoted] = await tx.update(users)
        .set({
          role: "professor",
          approvalStatus: "approved",
          name: user.name?.trim() ? user.name : claimed.name,
          updatedAt: new Date(),
        })
        .where(and(eq(users.id, user.id), inArray(users.role, ["user", "professor"]), isNull(users.deletedAt)))
        .returning({ id: users.id });
      if (!promoted) throw new Error("teacher-invite-promotion-failed");
      return claimed;
    });
    if (!accepted) {
      return NextResponse.json(INVALID, { status: 400, headers: NO_STORE });
    }

    await logAdminActivity({
      adminEmail: accepted.invitedByEmail,
      action: ADMIN_AUDIT_ACTIONS.TEACHER_INVITE_ACCEPT,
      targetName: accepted.name,
      targetEmail: sessionEmail,
      details: alreadyTeacher
        ? "Convite de professor aceito por conta que já era de professor aprovado."
        : "Convite de professor aceito; conta aprovada com papel professor.",
    });

    return NextResponse.json({
      success: true,
      alreadyTeacher,
      message: alreadyTeacher
        ? "Convite registrado. Sua conta já era de professor aprovado."
        : "Convite aceito. Sua conta agora é de professor aprovado.",
      redirectTo: "/professor",
    }, { headers: NO_STORE });
  } catch (error) {
    if (isTeacherInviteTableMissing(error)) {
      return NextResponse.json({ error: "Convites ainda não ativados. Tente novamente mais tarde.", code: "teacher_invite_table_missing" }, { status: 503, headers: NO_STORE });
    }
    console.error("Error accepting teacher invite:", error);
    return NextResponse.json({ error: "Não foi possível aceitar o convite." }, { status: 500, headers: NO_STORE });
  }
}

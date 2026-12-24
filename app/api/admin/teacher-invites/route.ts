import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { teacherInvites, users } from "@/drizzle/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { ADMIN_AUDIT_ACTIONS, logAdminActivity } from "@/lib/admin-audit";
import {
  TEACHER_INVITE_TTL_MS,
  buildTeacherInviteUrl,
  ensureTeacherInviteSchema,
  generateTeacherInviteToken,
  hashTeacherInviteToken,
  isTeacherInviteTableMissing,
} from "@/lib/teacher-invite";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function tableMissingResponse() {
  return NextResponse.json(
    { error: "Convites de professor ainda não ativados no banco. Tente novamente mais tarde.", code: "teacher_invite_table_missing" },
    { status: 503, headers: NO_STORE },
  );
}

/**
 * Convite de professor (papel mínimo: só `professor`). A administração
 * gera o link e envia pelo canal que já usa — sem e-mail pago. O token
 * aparece uma única vez nesta resposta; no banco fica só o hash.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403, headers: NO_STORE });
    }
    if (!(await allowLimitedRequest("admin-teacher-invite", session.user.email ?? "admin", 20))) {
      return NextResponse.json({ error: "Muitos convites em pouco tempo. Tente novamente mais tarde." }, { status: 429, headers: NO_STORE });
    }
    const parsed = await readLimitedJsonObject(request, 4096);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
    }
    const email = stringField(parsed.value, "email").trim().toLowerCase();
    const name = stringField(parsed.value, "name").trim();
    if (!email || !name) {
      return NextResponse.json({ error: "Nome e e-mail são obrigatórios." }, { status: 400, headers: NO_STORE });
    }
    if (email.length > 320 || !EMAIL_PATTERN.test(email)) {
      return NextResponse.json({ error: "E-mail inválido." }, { status: 400, headers: NO_STORE });
    }
    if (name.length < 2 || name.length > 180) {
      return NextResponse.json({ error: "Nome deve ter entre 2 e 180 caracteres." }, { status: 400, headers: NO_STORE });
    }
    if (!(await ensureTeacherInviteSchema())) return tableMissingResponse();

    const existingUser = await db.query.users.findFirst({ where: eq(users.email, email) });
    if (existingUser?.deletedAt) {
      return NextResponse.json({ error: "Já existe uma conta excluída com este e-mail. Recupere a conta antes de convidar." }, { status: 409, headers: NO_STORE });
    }
    if (existingUser && (existingUser.role === "admin" || existingUser.role === "super_admin")) {
      return NextResponse.json({ error: "Esta conta já é administrativa; convite de professor não se aplica." }, { status: 409, headers: NO_STORE });
    }
    if (existingUser?.role === "professor" && existingUser.approvalStatus === "approved") {
      return NextResponse.json({ error: "Esta conta já é de professor aprovado." }, { status: 409, headers: NO_STORE });
    }

    const token = generateTeacherInviteToken();
    const expiresAt = new Date(Date.now() + TEACHER_INVITE_TTL_MS);
    const invite = await db.transaction(async (tx) => {
      // Um convite pendente por e-mail: o novo revoga o anterior.
      await tx.update(teacherInvites)
        .set({ revokedAt: new Date() })
        .where(and(
          sql`lower(${teacherInvites.email}) = ${email}`,
          isNull(teacherInvites.acceptedAt),
          isNull(teacherInvites.revokedAt),
        ));
      const [created] = await tx.insert(teacherInvites).values({
        email,
        name,
        tokenHash: hashTeacherInviteToken(token),
        invitedByEmail: session.user.email ?? "admin",
        expiresAt,
      }).returning();
      return created;
    });

    await logAdminActivity({
      adminEmail: session.user.email ?? "admin",
      action: ADMIN_AUDIT_ACTIONS.TEACHER_INVITE_CREATE,
      targetName: name,
      targetEmail: email,
      details: `Convite de professor criado, válido até ${expiresAt.toISOString()}.`,
    });

    return NextResponse.json({
      message: "Convite criado. Copie o link e envie para a pessoa; ele aparece só agora e vale por 7 dias.",
      inviteUrl: buildTeacherInviteUrl(token),
      invite: {
        id: invite.id,
        name: invite.name,
        email: invite.email,
        expiresAt: invite.expiresAt,
        createdAt: invite.createdAt,
      },
    }, { headers: NO_STORE });
  } catch (error) {
    if (isTeacherInviteTableMissing(error)) return tableMissingResponse();
    console.error("Error creating teacher invite:", error);
    return NextResponse.json({ error: "Não foi possível criar o convite." }, { status: 500, headers: NO_STORE });
  }
}

export async function GET() {
  try {
    const session = await requireAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403, headers: NO_STORE });
    }
    if (!(await ensureTeacherInviteSchema())) return tableMissingResponse();
    const rows = await db.select({
      id: teacherInvites.id,
      name: teacherInvites.name,
      email: teacherInvites.email,
      invitedByEmail: teacherInvites.invitedByEmail,
      expiresAt: teacherInvites.expiresAt,
      acceptedAt: teacherInvites.acceptedAt,
      revokedAt: teacherInvites.revokedAt,
      createdAt: teacherInvites.createdAt,
    }).from(teacherInvites).orderBy(desc(teacherInvites.createdAt)).limit(20);
    return NextResponse.json({ invites: rows }, { headers: NO_STORE });
  } catch (error) {
    if (isTeacherInviteTableMissing(error)) return tableMissingResponse();
    console.error("Error listing teacher invites:", error);
    return NextResponse.json({ error: "Não foi possível listar os convites." }, { status: 500, headers: NO_STORE });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403, headers: NO_STORE });
    }
    const id = Number(request.nextUrl.searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Convite inválido." }, { status: 400, headers: NO_STORE });
    }
    if (!(await ensureTeacherInviteSchema())) return tableMissingResponse();
    const [revoked] = await db.update(teacherInvites)
      .set({ revokedAt: new Date() })
      .where(and(
        eq(teacherInvites.id, id),
        isNull(teacherInvites.acceptedAt),
        isNull(teacherInvites.revokedAt),
      ))
      .returning({ id: teacherInvites.id, name: teacherInvites.name, email: teacherInvites.email });
    if (!revoked) {
      return NextResponse.json({ error: "Convite não encontrado ou já encerrado." }, { status: 404, headers: NO_STORE });
    }
    await logAdminActivity({
      adminEmail: session.user.email ?? "admin",
      action: ADMIN_AUDIT_ACTIONS.TEACHER_INVITE_REVOKE,
      targetName: revoked.name,
      targetEmail: revoked.email,
      details: "Convite de professor revogado antes do aceite.",
    });
    return NextResponse.json({ success: true, message: "Convite revogado. O link não funciona mais." }, { headers: NO_STORE });
  } catch (error) {
    if (isTeacherInviteTableMissing(error)) return tableMissingResponse();
    console.error("Error revoking teacher invite:", error);
    return NextResponse.json({ error: "Não foi possível revogar o convite." }, { status: 500, headers: NO_STORE });
  }
}

import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { teacherInvites } from "@/drizzle/schema";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";
import {
  TEACHER_INVITE_TOKEN_PATTERN,
  ensureTeacherInviteSchema,
  hashTeacherInviteToken,
  isTeacherInviteTableMissing,
} from "@/lib/teacher-invite";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const INVALID = { error: "Convite inválido, expirado ou já utilizado. Peça um novo link à administração.", code: "invite_invalid" };

/** Confere o convite sem consumir: a tela mostra quem foi convidado. */
export async function POST(request: Request) {
  try {
    const ip = getRequestIp(request.headers);
    if (!(await allowLimitedRequest("teacher-invite-validate-ip", ip, 20))) {
      return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429, headers: NO_STORE });
    }
    const parsed = await readLimitedJsonObject(request, 4096);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
    const token = stringField(parsed.value, "token").trim();
    if (!TEACHER_INVITE_TOKEN_PATTERN.test(token)) {
      return NextResponse.json(INVALID, { status: 400, headers: NO_STORE });
    }
    if (!(await ensureTeacherInviteSchema())) {
      return NextResponse.json({ error: "Convites ainda não ativados. Tente novamente mais tarde.", code: "teacher_invite_table_missing" }, { status: 503, headers: NO_STORE });
    }
    const invite = await db.query.teacherInvites.findFirst({
      where: eq(teacherInvites.tokenHash, hashTeacherInviteToken(token)),
    });
    if (!invite || invite.acceptedAt || invite.revokedAt || invite.expiresAt.getTime() <= Date.now()) {
      return NextResponse.json(INVALID, { status: 400, headers: NO_STORE });
    }
    return NextResponse.json({
      invite: { name: invite.name, email: invite.email, expiresAt: invite.expiresAt },
    }, { headers: NO_STORE });
  } catch (error) {
    if (isTeacherInviteTableMissing(error)) {
      return NextResponse.json({ error: "Convites ainda não ativados. Tente novamente mais tarde.", code: "teacher_invite_table_missing" }, { status: 503, headers: NO_STORE });
    }
    console.error("Error validating teacher invite:", error);
    return NextResponse.json({ error: "Não foi possível conferir o convite." }, { status: 500, headers: NO_STORE });
  }
}

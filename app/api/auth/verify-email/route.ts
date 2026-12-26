import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";
import {
  consumeEmailVerificationToken,
  getEmailVerifiedAt,
  isAccountEmailVerified,
  issueEmailVerification,
} from "@/lib/email-verification";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * Confirmação do e-mail da conta de senha (link enviado no cadastro).
 * Token de 256 bits, guardado como SHA-256, uso único, expira em 24h;
 * emitir um novo invalida os anteriores. Sem essa prova a conta não é
 * aprovada nem aceita convite de professor (pré-sequestro).
 */
export async function POST(request: Request) {
  try {
    const parsed = await readLimitedJsonObject(request, 4096);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
    }
    const token = stringField(parsed.value, "token").trim();
    const ip = getRequestIp(request.headers);
    if (!(await allowLimitedRequest("email-verify-ip", ip, 20))) {
      return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429, headers: NO_STORE });
    }
    const tokenKey = createHash("sha256").update(token).digest("hex");
    if (!(await allowLimitedRequest("email-verify-token", tokenKey, 10))) {
      return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429, headers: NO_STORE });
    }
    const result = await consumeEmailVerificationToken(token);
    if (!result) {
      return NextResponse.json(
        { error: "Link inválido ou expirado. Entre na sua conta e peça um novo link de confirmação." },
        { status: 400, headers: NO_STORE },
      );
    }
    return NextResponse.json({ verified: true }, { headers: NO_STORE });
  } catch (error) {
    console.error("Email verification error:", error);
    return NextResponse.json({ error: "Não foi possível confirmar o e-mail." }, { status: 500, headers: NO_STORE });
  }
}

/** Reenvia o link para a conta da sessão (se ainda não verificada). */
export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const sessionEmail = session?.user?.email?.trim().toLowerCase();
    if (!sessionEmail) {
      return NextResponse.json({ error: "Faça login para continuar." }, { status: 401, headers: NO_STORE });
    }
    const ip = getRequestIp(request.headers);
    if (!(await allowLimitedRequest("email-verify-resend-ip", ip, 10))) {
      return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429, headers: NO_STORE });
    }
    if (!(await allowLimitedRequest("email-verify-resend-email", sessionEmail, 3))) {
      return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429, headers: NO_STORE });
    }
    const user = await db.query.users.findFirst({ where: eq(users.email, sessionEmail) });
    if (!user || user.deletedAt || !user.email) {
      return NextResponse.json({ error: "Faça login para continuar." }, { status: 401, headers: NO_STORE });
    }
    const emailVerifiedAt = await getEmailVerifiedAt(user.id);
    if (isAccountEmailVerified(user, emailVerifiedAt)) {
      return NextResponse.json({ verified: true, dispatched: false }, { headers: NO_STORE });
    }
    const { dispatched } = await issueEmailVerification({
      id: user.id,
      email: user.email,
      name: user.name,
    });
    return NextResponse.json({ verified: false, dispatched }, { headers: NO_STORE });
  } catch (error) {
    console.error("Email verification resend error:", error);
    return NextResponse.json({ error: "Não foi possível reenviar o link." }, { status: 500, headers: NO_STORE });
  }
}

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { and, eq, isNull } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword, isPasswordAcceptable } from "@/lib/password";
import { bumpSessionVersion } from "@/lib/session-version";
import { passwordResetTokens, users } from "@/drizzle/schema";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";
import { checkSensitiveReauth } from "@/lib/reauth";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  const userId = Number(session?.user?.id);
  if (!Number.isInteger(userId) || userId <= 0) return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });

  // Tentativas na senha atual têm limite próprio (por conta e por IP):
  // sessão aberta não vira oráculo de senha sem teto.
  const ip = getRequestIp(request.headers);
  if (!(await allowLimitedRequest("change-password-ip", ip, 20))) {
    return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429 });
  }
  if (!(await allowLimitedRequest("change-password-user", String(userId), 10))) {
    return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429 });
  }

  const parsed = await readLimitedJsonObject(request, 4096);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const password = stringField(parsed.value, "password");
  const confirmation = stringField(parsed.value, "confirmation");
  const currentPassword = stringField(parsed.value, "currentPassword");
  if (!isPasswordAcceptable(password) || password.length < 12 || !/[A-Z]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return NextResponse.json({ error: "Use uma senha forte com pelo menos 12 caracteres, incluindo maiúscula, número e símbolo." }, { status: 400 });
  }
  if (password !== confirmation) return NextResponse.json({ error: "As senhas não coincidem." }, { status: 400 });

  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user || user.deletedAt) return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });

  // Fora do primeiro acesso (senha temporária), definir/trocar a senha
  // exige reautenticação recente: senha atual ou login Google recente de
  // verdade (prompt=login+max_age=0). Conta só-Google não ganha uma
  // credencial nova só porque a sessão está aberta/roubada.
  if (!user.mustChangePassword) {
    const reauth = checkSensitiveReauth({
      passwordHash: user.passwordHash,
      currentPassword,
      provider: session?.user?.provider,
      reauthAt: session?.user?.reauthAt,
    });
    if (!reauth.ok) {
      return NextResponse.json(
        {
          error:
            reauth.code === "google_reauth_required"
              ? "Confirme sua identidade com o Google (senha digitada de novo) antes de definir uma senha."
              : "Informe a senha atual para trocar a senha.",
          code: reauth.code,
        },
        { status: 403 },
      );
    }
  }

  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash: hashPassword(password), mustChangePassword: false, updatedAt: new Date() }).where(eq(users.id, userId));
    // Link de reset emitido antes da troca não continua válido depois dela.
    await tx
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(passwordResetTokens.userId, userId), isNull(passwordResetTokens.usedAt)));
  });
  // Derruba sessões emitidas antes da troca, inclusive esta: o cliente
  // volta ao login e entra com a senha nova.
  await bumpSessionVersion(userId);
  return NextResponse.json({ ok: true, message: "Senha atualizada. Entre novamente com a nova senha." });
}

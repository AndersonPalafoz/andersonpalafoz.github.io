import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword, isPasswordAcceptable, verifyPassword } from "@/lib/password";
import { bumpSessionVersion } from "@/lib/session-version";
import { users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  const userId = Number(session?.user?.id);
  if (!Number.isInteger(userId) || userId <= 0) return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });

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

  // Fora do primeiro acesso (senha temporária), trocar a senha exige a
  // senha atual: sessão aberta/roubada sozinha não troca a credencial.
  if (!user.mustChangePassword && user.passwordHash) {
    if (!currentPassword || !verifyPassword(currentPassword, user.passwordHash)) {
      return NextResponse.json({ error: "Informe a senha atual para trocar a senha." }, { status: 403 });
    }
  }

  await db.update(users).set({ passwordHash: hashPassword(password), mustChangePassword: false, updatedAt: new Date() }).where(eq(users.id, userId));
  // Derruba sessões emitidas antes da troca, inclusive esta: o cliente
  // volta ao login e entra com a senha nova.
  await bumpSessionVersion(userId);
  return NextResponse.json({ ok: true, message: "Senha atualizada. Entre novamente com a nova senha." });
}

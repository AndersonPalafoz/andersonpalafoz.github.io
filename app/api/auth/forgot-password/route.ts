import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { passwordResetTokens, users } from "@/drizzle/schema";
import { sendEmailNotification } from "@/lib/email";
import { isPasswordAcceptable, hashPassword } from "@/lib/password";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";
import { bumpSessionVersion } from "@/lib/session-version";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { markEmailVerified } from "@/lib/email-verification";

function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }

function getCanonicalOrigin() {
  const configuredOrigin = process.env.NEXTAUTH_URL
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null)
    || (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : null);
  if (!configuredOrigin) return null;

  try {
    const url = new URL(configuredOrigin);
    const allowedProtocol = url.protocol === "https:" || (process.env.NODE_ENV !== "production" && url.protocol === "http:");
    if (url.username || url.password || !allowedProtocol) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] || character);
}

const recoveryResponse = () => NextResponse.json({ accepted: true, message: "Se o e-mail estiver cadastrado, enviaremos instruções de recuperação." });

export async function POST(request: Request) {
  try {
    const ip = getRequestIp(request.headers);
    if (!(await allowLimitedRequest("password-recovery-ip", ip, 20))) return recoveryResponse();

    const parsed = await readLimitedJsonObject(request, 4096);
    if (!parsed.ok) return recoveryResponse();
    const normalizedEmail = stringField(parsed.value, "email").trim().toLowerCase();
    if (normalizedEmail.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return recoveryResponse();
    if (!(await allowLimitedRequest("password-recovery-email", normalizedEmail, 3))) return recoveryResponse();

    const user = await db.query.users.findFirst({ where: eq(users.email, normalizedEmail) });
    const passwordLoginMethods = ["credentials", "external-password", "admin-created"];
    const canRecoverPassword = Boolean(
      user &&
        passwordLoginMethods.includes(user.loginMethod ?? "") &&
        user.passwordHash &&
        !user.deletedAt &&
        !(user.loginMethod === "external-password" && user.mustChangePassword !== false),
    );
    if (user?.email && canRecoverPassword) {
      const token = randomBytes(32).toString("hex");
      // Pedido novo invalida os links anteriores ainda válidos: só o
      // último link enviado funciona.
      await db.transaction(async (tx) => {
        await tx.update(passwordResetTokens)
          .set({ usedAt: new Date() })
          .where(and(eq(passwordResetTokens.userId, user.id), isNull(passwordResetTokens.usedAt)));
        await tx.insert(passwordResetTokens).values({ userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
      });
      const origin = getCanonicalOrigin();
      if (origin) {
        const resetUrl = new URL("/redefinir-senha", origin);
        resetUrl.searchParams.set("token", token);
        const safeName = escapeHtml(user.name || "usuário");
        const safeResetUrl = escapeHtml(resetUrl.toString());
        await sendEmailNotification({
          to: user.email,
          subject: "Redefinição segura de senha",
          htmlContent: `<p>Olá, ${safeName}.</p><p>Use o link abaixo para redefinir sua senha. Ele expira em 30 minutos e só pode ser usado uma vez.</p><p><a href="${safeResetUrl}">${safeResetUrl}</a></p>`,
        });
      }
    }
    return recoveryResponse();
  } catch (error) {
    console.error("Forgot password error:", error);
    return recoveryResponse();
  }
}

export async function PUT(request: Request) {
  try {
    const parsed = await readLimitedJsonObject(request, 4096);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    const token = stringField(parsed.value, "token");
    const password = stringField(parsed.value, "password");
    if (!isPasswordAcceptable(password)) return NextResponse.json({ error: "A senha deve ter entre 12 e 128 caracteres, com letra maiúscula, número e símbolo." }, { status: 400 });
    if (!/^[a-f0-9]{64}$/.test(token)) return NextResponse.json({ error: "Token inválido ou expirado." }, { status: 400 });
    // A validação do token não tinha limite de tentativas. Limita por IP e por
    // token (mesmo padrão do POST e do login), sem quebrar o fluxo legítimo:
    // o token tem 256 bits, expira em 30 min e só pode ser usado uma vez.
    const ip = getRequestIp(request.headers);
    if (!(await allowLimitedRequest("password-reset-attempt-ip", ip, 10))) return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429 });
    const tokenHash = hashToken(token);
    if (!(await allowLimitedRequest("password-reset-attempt-token", tokenHash, 10))) return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429 });
    const result = await db.transaction(async (tx) => {
      const [reset] = await tx.update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(and(eq(passwordResetTokens.tokenHash, tokenHash), isNull(passwordResetTokens.usedAt), gt(passwordResetTokens.expiresAt, sql`now()`)))
        .returning({ userId: passwordResetTokens.userId });
      if (!reset) return "invalid" as const;

      const [updatedUser] = await tx.update(users)
        .set({ passwordHash: hashPassword(password), mustChangePassword: false, updatedAt: new Date() })
        .where(and(
          eq(users.id, reset.userId),
          inArray(users.loginMethod, ["credentials", "external-password", "admin-created"]),
          or(ne(users.loginMethod, "external-password"), eq(users.mustChangePassword, false)),
          isNull(users.deletedAt),
        ))
        .returning({ id: users.id });
      if (!updatedUser) return { status: "ineligible" } as const;
      // Reset concluído invalida qualquer outro link pendente e prova o
      // controle do e-mail (o link foi enviado para ele).
      await tx.update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(and(eq(passwordResetTokens.userId, reset.userId), isNull(passwordResetTokens.usedAt)));
      await markEmailVerified(tx, reset.userId);
      return { status: "reset", userId: reset.userId } as const;
    });
    if (result === "invalid") return NextResponse.json({ error: "Token inválido ou expirado." }, { status: 400 });
    if (result.status === "ineligible") return NextResponse.json({ error: "Esta conta não pode usar este fluxo de recuperação." }, { status: 403 });
    // Reset derruba sessões abertas antes da troca de senha.
    await bumpSessionVersion(result.userId);
    return NextResponse.json({ reset: true });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json({ error: "Não foi possível redefinir a senha." }, { status: 500 });
  }
}

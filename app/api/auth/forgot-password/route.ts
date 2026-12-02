import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { passwordResetTokens, users } from "@/drizzle/schema";
import { sendEmailNotification } from "@/lib/email";
import { isPasswordAcceptable, hashPassword } from "@/lib/password";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";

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

    const { email } = await request.json();
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (normalizedEmail.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return recoveryResponse();
    if (!(await allowLimitedRequest("password-recovery-email", normalizedEmail, 3))) return recoveryResponse();

    const user = await db.query.users.findFirst({ where: eq(users.email, normalizedEmail) });
    const canRecoverExternalPassword = user?.loginMethod === "external-password" && user.mustChangePassword === false && user.approvalStatus === "approved";
    if (user?.email && canRecoverExternalPassword) {
      const token = randomBytes(32).toString("hex");
      await db.insert(passwordResetTokens).values({ userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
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
    const { token, password } = await request.json();
    if (!isPasswordAcceptable(String(password || ""))) return NextResponse.json({ error: "A senha deve ter ao menos 8 caracteres, uma letra e um número." }, { status: 400 });
    const tokenHash = hashToken(String(token || ""));
    const reset = await db.query.passwordResetTokens.findFirst({ where: and(eq(passwordResetTokens.tokenHash, tokenHash), isNull(passwordResetTokens.usedAt)) });
    if (!reset || reset.expiresAt.getTime() < Date.now()) return NextResponse.json({ error: "Token inválido ou expirado." }, { status: 400 });
    const resetUser = await db.query.users.findFirst({ where: eq(users.id, reset.userId) });
    const canResetExternalPassword = resetUser?.loginMethod === "external-password" && resetUser.mustChangePassword === false && resetUser.approvalStatus === "approved";
    if (!canResetExternalPassword) return NextResponse.json({ error: "Esta conta não pode usar este fluxo de recuperação." }, { status: 403 });
    await db.update(users).set({ passwordHash: hashPassword(String(password)), mustChangePassword: false, updatedAt: new Date() }).where(eq(users.id, reset.userId));
    await db.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, reset.id));
    return NextResponse.json({ reset: true });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json({ error: "Não foi possível redefinir a senha." }, { status: 500 });
  }
}

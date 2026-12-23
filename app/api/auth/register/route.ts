import { SUPER_ADMIN_EMAIL as RESERVED_ADMIN_EMAIL } from "@/lib/role-capabilities";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { hashPassword, isPasswordAcceptable } from "@/lib/password";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";

// E-mail administrativo reservado: nunca pode ser cadastrado por aqui.
// O cadastro com ele retorna 409, igual a e-mail já existente (sem revelar o motivo).

export async function POST(request: Request) {
  try {
    const ip = getRequestIp(request.headers);
    if (!(await allowLimitedRequest("register-ip", ip, 8))) {
      return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429 });
    }

    const body = await request.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Informe nome e e-mail válidos." }, { status: 400 });
    if (!isPasswordAcceptable(password)) return NextResponse.json({ error: "A senha deve ter entre 12 e 128 caracteres, com letra maiúscula, número e símbolo." }, { status: 400 });
    const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
    if (existing || email === RESERVED_ADMIN_EMAIL) return NextResponse.json({ error: "Já existe uma conta com este e-mail. Entre ou recupere sua senha." }, { status: 409 });

    const created = await db.insert(users).values({ openId: `credentials_${randomUUID()}`, name, email, passwordHash: hashPassword(password), loginMethod: "credentials", role: "user", approvalStatus: "pending" }).returning();
    return NextResponse.json({ created: true, user: { id: created[0]?.id, email, approvalStatus: "pending" } }, { status: 201 });
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json({ error: "Não foi possível criar a conta." }, { status: 500 });
  }
}

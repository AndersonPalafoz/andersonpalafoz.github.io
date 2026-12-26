import { SUPER_ADMIN_EMAIL as RESERVED_ADMIN_EMAIL } from "@/lib/role-capabilities";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { hashPassword, isPasswordAcceptable } from "@/lib/password";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { validateAcceptanceDeclarations } from "@/lib/consent-guardrails";
import { issueEmailVerification } from "@/lib/email-verification";

// E-mail administrativo reservado: nunca pode ser cadastrado por aqui.
// O cadastro com ele retorna 409, igual a e-mail já existente (sem revelar o motivo).

export async function POST(request: Request) {
  try {
    const ip = getRequestIp(request.headers);
    if (!(await allowLimitedRequest("register-ip", ip, 8))) {
      return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429 });
    }

    const parsed = await readLimitedJsonObject(request, 8192);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    // P0 CDC/LGPD: conta não nasce sem aceite dos termos/privacidade e
    // declaração de maioridade ou de responsável legal pelo menor. A
    // persistência da prova depende do gate de schema documentado em
    // docs/p0-cdc-lgpd-gates-20261226.md (sem coluna hoje).
    const acceptanceError = validateAcceptanceDeclarations(parsed.value);
    if (acceptanceError) return NextResponse.json(acceptanceError, { status: 400 });
    const name = stringField(parsed.value, "name").trim();
    const email = stringField(parsed.value, "email").trim().toLowerCase();
    const password = stringField(parsed.value, "password");
    if (!name || name.length > 160 || email.length > 320 || !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Informe nome e e-mail válidos." }, { status: 400 });
    if (!isPasswordAcceptable(password)) return NextResponse.json({ error: "A senha deve ter entre 12 e 128 caracteres, com letra maiúscula, número e símbolo." }, { status: 400 });
    const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
    if (existing || email === RESERVED_ADMIN_EMAIL) return NextResponse.json({ error: "Já existe uma conta com este e-mail. Entre ou recupere sua senha." }, { status: 409 });

    const created = await db.insert(users).values({ openId: `credentials_${randomUUID()}`, name, email, passwordHash: hashPassword(password), loginMethod: "credentials", role: "user", approvalStatus: "pending" }).returning();
    // Conta de senha nasce com e-mail NÃO verificado (pré-sequestro): o
    // link de confirmação vai ao e-mail informado e, sem a prova, a conta
    // não é aprovada nem aceita convite de professor. Falha no envio não
    // desfaz o cadastro nem marca nada como verificado.
    let verificationDispatched = false;
    if (created[0]?.id) {
      verificationDispatched = await issueEmailVerification({ id: created[0].id, email, name })
        .then((result) => result.dispatched)
        .catch((error) => {
          console.error("Não foi possível emitir verificação de e-mail:", error);
          return false;
        });
    }
    return NextResponse.json({ created: true, emailVerified: false, verificationDispatched, user: { id: created[0]?.id, email, approvalStatus: "pending" } }, { status: 201 });
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json({ error: "Não foi possível criar a conta." }, { status: 500 });
  }
}

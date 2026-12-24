import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { isSuperadmin, isAdminRole } from "@/lib/role-capabilities";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { ADMIN_AUDIT_ACTIONS, logAdminActivity } from "@/lib/admin-audit";

const VALID_ROLES = ["user", "professor", "admin"] as const;
const NO_STORE = { "Cache-Control": "private, no-store" };
// Formato simples e tetos do schema (email varchar 320, nome exibido curto).
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Provisionamento manual pela administração (aluno/admin). Professor NÃO
 * nasce aqui: entra por convite com aceite da própria pessoa
 * (/api/admin/teacher-invites), para ninguém ganhar papel docente sem
 * confirmar a conta. Corpo limitado, formato/tamanho validados, ritmo
 * limitado por admin e auditoria de quem criou quem, com qual papel.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin();

    if (!session) {
      return NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403, headers: NO_STORE });
    }
    const hasGlobalGovernance = isSuperadmin({
      email: session.user.email,
      role: session.user.role as "user" | "student" | "professor" | "admin" | "super_admin" | undefined,
    });

    if (!(await allowLimitedRequest("admin-user-create", session.user.email ?? "admin", 20))) {
      return NextResponse.json(
        { error: "Muitas contas criadas em pouco tempo. Tente novamente mais tarde." },
        { status: 429, headers: NO_STORE },
      );
    }

    const parsed = await readLimitedJsonObject(request, 4096);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
    }
    const body = parsed.value;
    const email = stringField(body, "email").trim().toLowerCase();
    const name = stringField(body, "name").trim();
    const role = typeof body.role === "string" && body.role ? body.role : "user";

    if (!email || !name) {
      return NextResponse.json({ error: "Nome e email são obrigatórios." }, { status: 400, headers: NO_STORE });
    }
    if (email.length > 320 || !EMAIL_PATTERN.test(email)) {
      return NextResponse.json({ error: "Email inválido." }, { status: 400, headers: NO_STORE });
    }
    if (name.length < 2 || name.length > 180) {
      return NextResponse.json({ error: "Nome deve ter entre 2 e 180 caracteres." }, { status: 400, headers: NO_STORE });
    }

    if (!VALID_ROLES.includes(role as (typeof VALID_ROLES)[number])) {
      return NextResponse.json({ error: "Papel inválido." }, { status: 400, headers: NO_STORE });
    }
    if (role === "professor") {
      return NextResponse.json(
        { error: "Professor entra por convite com aceite. Use Convidar professor nesta mesma tela.", code: "teacher_invite_required" },
        { status: 400, headers: NO_STORE },
      );
    }
    if (!hasGlobalGovernance && isAdminRole(role)) {
      return NextResponse.json({ error: "Somente o superadministrador pode criar novas contas administrativas." }, { status: 403, headers: NO_STORE });
    }

    const existingUser = await db.query.users.findFirst({
      where: (table, { eq }) => eq(table.email, email),
    });

    if (existingUser) {
      return NextResponse.json({ error: "Já existe uma conta com este email." }, { status: 409, headers: NO_STORE });
    }

    const newUser = await db
      .insert(users)
      .values({
        email,
        name,
        role: role as (typeof VALID_ROLES)[number],
        approvalStatus: "approved",
        openId: `manual-${crypto.randomUUID()}`,
        loginMethod: "admin-created",
      })
      .returning();

    await logAdminActivity({
      adminEmail: session.user.email ?? "admin",
      action: ADMIN_AUDIT_ACTIONS.CREATE,
      targetName: name,
      targetEmail: email,
      details: `Conta criada manualmente com papel ${role} e acesso aprovado.`,
    });

    return NextResponse.json({
      message: "Usuário criado com acesso aprovado e progresso inicial zerado.",
      user: {
        id: newUser[0].id,
        email: newUser[0].email,
        name: newUser[0].name,
        role: newUser[0].role,
        approvalStatus: newUser[0].approvalStatus,
      },
    }, { headers: NO_STORE });
  } catch (error) {
    console.error("Error creating user:", error);
    return NextResponse.json({ error: "Não foi possível criar o usuário." }, { status: 500, headers: NO_STORE });
  }
}

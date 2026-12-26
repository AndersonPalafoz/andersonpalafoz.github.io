import { SUPER_ADMIN_EMAIL, isAdminRole } from "@/lib/role-capabilities";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { validateAcceptanceDeclarations } from "@/lib/consent-guardrails";

const ALLOWED_REQUESTS = new Set(["student", "professor"]);

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.email === SUPER_ADMIN_EMAIL || isAdminRole(session.user.role)) {
      return NextResponse.json({ error: "Administrators do not need to request a role" }, { status: 400 });
    }

    const parsed = await readLimitedJsonObject(request, 2048);
    if (!parsed.ok && parsed.status === 413) {
      return NextResponse.json({ error: parsed.error }, { status: 413 });
    }
    const requestedRole = parsed.ok ? stringField(parsed.value, "requestedRole") : "";
    if (!ALLOWED_REQUESTS.has(requestedRole)) {
      return NextResponse.json({ error: "requestedRole must be student or professor" }, { status: 400 });
    }
    // P0 CDC/LGPD: quem entrou por login social não passou pelo
    // cadastro; a solicitação de acesso de aluno exige o mesmo aceite
    // e a mesma declaração de maioridade/responsável legal.
    if (requestedRole === "student") {
      const acceptanceError = validateAcceptanceDeclarations(parsed.ok ? parsed.value : null);
      if (acceptanceError) return NextResponse.json(acceptanceError, { status: 400 });
    }

    const currentUser = await db.query.users.findFirst({
      where: eq(users.email, session.user.email),
    });
    if (!currentUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (currentUser.deletedAt || currentUser.mustChangePassword) {
      return NextResponse.json({ error: "Account is blocked" }, { status: 403 });
    }
    // Conta recusada não volta à fila por esta rota; reabertura é decisão
    // administrativa. Limite por usuário evita spam na fila de aprovação.
    if (currentUser.approvalStatus === "rejected") {
      return NextResponse.json({ error: "Solicitação recusada. Fale com a administração." }, { status: 403 });
    }
    if (!(await allowLimitedRequest("request-role", String(currentUser.id), 5))) {
      return NextResponse.json({ error: "Muitas solicitações. Tente mais tarde." }, { status: 429 });
    }

    const updated = await db
      .update(users)
      .set({
        requestedRole,
        approvalStatus: currentUser.approvalStatus === "approved" ? "approved" : "pending",
        updatedAt: new Date(),
      })
      .where(eq(users.id, currentUser.id))
      .returning({ id: users.id, requestedRole: users.requestedRole, approvalStatus: users.approvalStatus });

    return NextResponse.json({ user: updated[0] });
  } catch (error) {
    console.error("Error requesting role:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

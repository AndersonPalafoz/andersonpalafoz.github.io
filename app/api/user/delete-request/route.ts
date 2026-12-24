import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { isAdminRole } from "@/lib/role-capabilities";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { verifyPassword } from "@/lib/password";
import { notifications, users } from "@/drizzle/schema";

export const dynamic = "force-dynamic";

/**
 * Solicitação de exclusão da própria conta. NÃO exclui na hora: registra o
 * pedido (notificação aos administradores + comprovante ao aluno) para
 * efetivação manual. Prazo/retenção não são prometidos aqui — dependem de
 * decisão registrada do responsável (gate no relatório do lote).
 */
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  const user = auth.user;
  if (isAdminRole(user.role)) {
    return NextResponse.json({ error: "Contas administrativas não usam este fluxo. Fale com o superadministrador." }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  }
  const parsed = await readLimitedJsonObject(request, 4096);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: { "Cache-Control": "private, no-store" } });
  }
  const body = parsed.value;
  if (body.confirm !== "EXCLUIR") {
    return NextResponse.json({ error: 'Para confirmar, digite EXCLUIR.' }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }
  if (!(await allowLimitedRequest("user-delete-request", String(user.id), 3))) {
    return NextResponse.json({ error: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." }, { status: 429, headers: { "Cache-Control": "private, no-store" } });
  }
  // Conta com senha exige a senha atual além de digitar EXCLUIR; conta
  // só-Google/sem senha segue com sessão + confirmação até fluxo próprio.
  if (user.passwordHash) {
    const currentPassword = stringField(body, "currentPassword");
    if (!currentPassword || !verifyPassword(currentPassword, user.passwordHash)) {
      return NextResponse.json(
        { error: "Informe sua senha atual para solicitar a exclusão.", code: "reauth_required" },
        { status: 403, headers: { "Cache-Control": "private, no-store" } },
      );
    }
  }

  const existing = await db.query.notifications.findFirst({
    where: and(eq(notifications.userId, user.id), eq(notifications.type, "account_delete_request"), isNull(notifications.readAt)),
  });
  if (existing) {
    return NextResponse.json({ success: true, alreadyRequested: true, message: "Sua solicitação de exclusão já está registrada e aguardando análise." }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const admins = await db.select({ id: users.id }).from(users)
    .where(and(inArray(users.role, ["admin", "super_admin"]), isNull(users.deletedAt)));
  const requestedAt = new Date().toISOString();
  await db.insert(notifications).values([
    ...admins.map((admin) => ({
      userId: admin.id,
      type: "account_delete_request_admin",
      title: "Solicitação de exclusão de conta",
      message: `O aluno ${user.name ?? user.email ?? user.id} solicitou a exclusão da própria conta.`,
      metadata: JSON.stringify({ requesterUserId: user.id, requestedAt }),
      readAt: null,
    })),
    {
      userId: user.id,
      type: "account_delete_request",
      title: "Solicitação de exclusão registrada",
      message: "Recebemos seu pedido de exclusão de conta. Ele será analisado pela administração; sua conta continua ativa até a efetivação.",
      metadata: JSON.stringify({ requestedAt }),
      readAt: null,
    },
  ]);

  return NextResponse.json({ success: true, alreadyRequested: false, message: "Solicitação registrada. Sua conta continua ativa até a administração efetivar a exclusão." }, { headers: { "Cache-Control": "private, no-store" } });
}

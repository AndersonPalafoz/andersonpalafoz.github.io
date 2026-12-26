import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { and, inArray, isNull } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { isAdminRole } from "@/lib/role-capabilities";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { checkSensitiveReauth } from "@/lib/reauth";
import { notifications, users } from "@/drizzle/schema";
import { createOrGetOpenDeletionRequest, getOwnDeletionRequest } from "@/lib/lgpd-server";

export const dynamic = "force-dynamic";

/**
 * Solicitação de exclusão da própria conta (lote 5 LGPD). NÃO exclui na
 * hora: registra o pedido na trilha lgpd_requests com o SLA da política
 * (confirmação em 2 dias úteis, resposta em 15 dias corridos), notifica a
 * administração e devolve protocolo + prazos ao titular. A efetivação é
 * manual (superadmin) e o que for retido por lei fica registrado no pedido.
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
  // Além de digitar EXCLUIR, exige reautenticação recente (lib/reauth.ts):
  // senha atual ou login Google recente; sessão aberta sozinha não basta,
  // inclusive em conta só-Google/sem senha.
  const reauth = checkSensitiveReauth({
    passwordHash: user.passwordHash,
    currentPassword: stringField(body, "currentPassword"),
    provider: auth.session.user.provider,
    reauthAt: auth.session.user.reauthAt,
  });
  if (!reauth.ok) {
    return NextResponse.json(
      {
        error: reauth.code === "google_reauth_required"
          ? "Confirme sua identidade com o Google para solicitar a exclusão."
          : "Informe sua senha atual ou confirme com o Google para solicitar a exclusão.",
        code: reauth.code,
      },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const created = await createOrGetOpenDeletionRequest(user.id);
  if (!created) {
    return NextResponse.json({ error: "Não foi possível registrar o pedido agora. Tente novamente ou use o canal de privacidade." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
  const lgpdRequest = created.request;
  if (created.alreadyRequested) {
    return NextResponse.json({
      success: true,
      alreadyRequested: true,
      protocol: lgpdRequest.id,
      status: lgpdRequest.status,
      requestedAt: lgpdRequest.requestedAt,
      ackDueAt: lgpdRequest.ackDueAt,
      dueAt: lgpdRequest.dueAt,
      message: "Sua solicitação de exclusão já está registrada e aguardando análise.",
    }, { headers: { "Cache-Control": "private, no-store" } });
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
      metadata: JSON.stringify({ requesterUserId: user.id, requestedAt, lgpdRequestId: lgpdRequest.id, dueAt: lgpdRequest.dueAt.toISOString() }),
      readAt: null,
    })),
    {
      userId: user.id,
      type: "account_delete_request",
      title: "Solicitação de exclusão registrada",
      message: "Recebemos seu pedido de exclusão de conta. Ele será analisado pela administração; sua conta continua ativa até a efetivação.",
      metadata: JSON.stringify({ requestedAt, lgpdRequestId: lgpdRequest.id, dueAt: lgpdRequest.dueAt.toISOString() }),
      readAt: null,
    },
  ]);

  return NextResponse.json({
    success: true,
    alreadyRequested: false,
    protocol: lgpdRequest.id,
    status: lgpdRequest.status,
    requestedAt: lgpdRequest.requestedAt,
    ackDueAt: lgpdRequest.ackDueAt,
    dueAt: lgpdRequest.dueAt,
    message: "Solicitação registrada. Confirmamos o recebimento em até 2 dias úteis e respondemos em até 15 dias corridos. Sua conta continua ativa até a administração efetivar a exclusão.",
  }, { headers: { "Cache-Control": "private, no-store" } });
}

/** Status consultável do próprio pedido de exclusão (trilha/SLA). */
export async function GET() {
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Não autenticado." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const request = await getOwnDeletionRequest(auth.user.id);
  if (!request) {
    return NextResponse.json({ request: null }, { headers: { "Cache-Control": "private, no-store" } });
  }
  return NextResponse.json({
    request: {
      protocol: request.id,
      status: request.status,
      requestedAt: request.requestedAt,
      ackDueAt: request.ackDueAt,
      dueAt: request.dueAt,
      acknowledgedAt: request.acknowledgedAt,
      completedAt: request.completedAt,
      retainedSummary: request.retainedSummary,
    },
  }, { headers: { "Cache-Control": "private, no-store" } });
}

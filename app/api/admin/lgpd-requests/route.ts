import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { isRequestOverdue, type LgpdRequestStatus } from "@/lib/lgpd-policy";
import { listLgpdRequests, updateLgpdRequest } from "@/lib/lgpd-server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const STATUSES: LgpdRequestStatus[] = [
  "received",
  "in_progress",
  "completed",
  "completed_with_retention",
  "rejected_with_reason",
];

/**
 * Trilha administrativa dos pedidos LGPD (lote 5): lista com SLA de 15 dias
 * e atualização de status/responsável/resumo do retido. A exclusão em si
 * continua no fluxo de usuários (superadmin, lixeira primeiro); aqui só se
 * registra o andamento e o que ficou retido e por quê.
 */
export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403, headers: NO_STORE });
  }
  const now = new Date();
  const requests = await listLgpdRequests();
  return NextResponse.json(
    {
      requests: requests.map((request) => ({
        ...request,
        overdue: isRequestOverdue(request, now),
      })),
    },
    { headers: NO_STORE },
  );
}

export async function PATCH(request: Request) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403, headers: NO_STORE });
  }
  const parsed = await readLimitedJsonObject(request, 8192);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
  }
  const body = parsed.value;
  const id = typeof body.id === "number" ? body.id : Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400, headers: NO_STORE });
  }
  const status = stringField(body, "status") as LgpdRequestStatus;
  if (status && !STATUSES.includes(status)) {
    return NextResponse.json({ error: "Status inválido." }, { status: 400, headers: NO_STORE });
  }
  if (status === "completed_with_retention" && !stringField(body, "retainedSummary").trim()) {
    return NextResponse.json(
      { error: "Informe o que foi retido e por quê para concluir com retenção." },
      { status: 400, headers: NO_STORE },
    );
  }
  if (status === "rejected_with_reason" && !stringField(body, "resolutionNote").trim()) {
    return NextResponse.json(
      { error: "Informe o motivo da recusa." },
      { status: 400, headers: NO_STORE },
    );
  }

  const updated = await updateLgpdRequest(id, {
    status: status || undefined,
    responsibleUserId: session.user.id ?? null,
    retainedSummary: stringField(body, "retainedSummary") || undefined,
    resolutionNote: stringField(body, "resolutionNote") || undefined,
  });
  if (!updated) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404, headers: NO_STORE });
  }
  return NextResponse.json({ request: updated }, { headers: NO_STORE });
}

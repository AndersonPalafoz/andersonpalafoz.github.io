import { NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/admin-auth";
import { isAllowedMaterialRemoteUrl } from "@/lib/material-download";
import { portalMaterialDownloadPath } from "@/lib/material-download-token";
import { loadPortalMaterialForUser } from "@/lib/portal-material";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * Download de material de turma externa sem expor a URL crua no portal:
 * confere conta aprovada + vínculo com a turma e emite token curto de
 * escopo "portal" para o proxy (`./file`). Antes redirecionava 302 para a
 * URL crua — link compartilhado burlava matrícula e revogação.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApprovedUser();
  if (!auth) {
    return NextResponse.json({ error: "Acesso restrito a contas aprovadas." }, { status: 403, headers: NO_STORE });
  }
  const materialId = Number((await params).id);
  if (!Number.isInteger(materialId) || materialId <= 0) {
    return NextResponse.json({ error: "Material não encontrado." }, { status: 404, headers: NO_STORE });
  }

  const material = await loadPortalMaterialForUser(materialId, auth.user);
  if (!material) {
    return NextResponse.json({ error: "Material não encontrado." }, { status: 404, headers: NO_STORE });
  }
  if (!isAllowedMaterialRemoteUrl(material.fileUrl)) {
    // Mesma allowlist do download da biblioteca: origem fora dela (host
    // arbitrário, http, IP) não é buscada pelo servidor. Material assim
    // precisa migrar para Drive/Supabase para voltar a baixar pelo portal.
    return NextResponse.json({ error: "Material indisponível." }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.redirect(
    new URL(portalMaterialDownloadPath(materialId, auth.user.id), request.url),
    { status: 302, headers: NO_STORE },
  );
}

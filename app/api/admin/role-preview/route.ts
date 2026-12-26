import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { ADMIN_AUDIT_ACTIONS, logAdminActivity } from "@/lib/admin-audit";
import {
  isPreviewRole,
  ROLE_PREVIEW_COOKIE,
  ROLE_PREVIEW_MAX_AGE_SECONDS,
  type PreviewRole,
} from "@/lib/role-preview-shared";

export const dynamic = "force-dynamic";
export { ROLE_PREVIEW_COOKIE };

function currentPreviewRole(request: Request): PreviewRole | null {
  const cookieHeader = request.headers.get("cookie") || "";
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === ROLE_PREVIEW_COOKIE) {
      const value = decodeURIComponent(rest.join("="));
      return isPreviewRole(value) ? value : null;
    }
  }
  return null;
}

function previewResponse(role: PreviewRole | null, refreshed: boolean) {
  const response = NextResponse.json(
    {
      success: true,
      previewRole: role,
      refreshed,
      maxAgeSeconds: role ? ROLE_PREVIEW_MAX_AGE_SECONDS : 0,
      expiresAt: role
        ? new Date(Date.now() + ROLE_PREVIEW_MAX_AGE_SECONDS * 1000).toISOString()
        : null,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
  response.cookies.set(ROLE_PREVIEW_COOKIE, role || "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: role ? ROLE_PREVIEW_MAX_AGE_SECONDS : 0,
  });
  return response;
}

/**
 * "Ver como" auditado: só superadmin, registra entrada/saída em
 * admin_audit_logs e grava cookie httpOnly. Com role=student o proxy
 * bloqueia qualquer mutação em /api (somente leitura de verdade, sem ação
 * em nome do aluno); sair da prévia continua permitido.
 *
 * A renovação periódica (`refresh: true`, mesmo papel já no cookie) só
 * estende o prazo e não polui a auditoria. Antes o cookie vencia em 2h
 * enquanto o papel visual ficava no localStorage sem prazo: servidor e
 * interface divergiam e a prévia "voltava" para superadmin no meio do
 * uso. Agora os dois lados são sincronizados e a prévia permanece até a
 * saída manual.
 */
export async function POST(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth?.user?.email) return NextResponse.json({ error: "Não autorizado." }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  const body = await request.json().catch(() => null);
  const role = body && typeof body.role === "string" ? body.role : null;
  if (role !== null && !isPreviewRole(role)) {
    return NextResponse.json({ error: "Papel de visualização inválido." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }

  const refresh = Boolean(body?.refresh);
  if (refresh && role && currentPreviewRole(request) === role) {
    return previewResponse(role, true);
  }

  await logAdminActivity({
    adminEmail: auth.user.email,
    action: ADMIN_AUDIT_ACTIONS.ROLE_PREVIEW,
    details: role ? `Entrou em "ver como ${role}"${role === "student" ? " (somente leitura)" : ""}.` : 'Saiu do modo "ver como".',
  });

  return previewResponse(role, false);
}

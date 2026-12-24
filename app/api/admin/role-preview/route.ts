import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { ADMIN_AUDIT_ACTIONS, logAdminActivity } from "@/lib/admin-audit";

export const dynamic = "force-dynamic";
export const ROLE_PREVIEW_COOKIE = "ap_role_preview";

const PREVIEW_ROLES = new Set(["admin", "professor", "student"]);

/**
 * "Ver como" auditado: só superadmin, registra entrada/saída em
 * admin_audit_logs e grava cookie httpOnly. Com role=student o proxy
 * bloqueia qualquer mutação em /api (somente leitura de verdade, sem ação
 * em nome do aluno); sair da prévia continua permitido.
 */
export async function POST(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth?.user?.email) return NextResponse.json({ error: "Não autorizado." }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  const body = await request.json().catch(() => null);
  const role = body && typeof body.role === "string" ? body.role : null;
  if (role !== null && !PREVIEW_ROLES.has(role)) {
    return NextResponse.json({ error: "Papel de visualização inválido." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }

  await logAdminActivity({
    adminEmail: auth.user.email,
    action: ADMIN_AUDIT_ACTIONS.ROLE_PREVIEW,
    details: role ? `Entrou em "ver como ${role}"${role === "student" ? " (somente leitura)" : ""}.` : 'Saiu do modo "ver como".',
  });

  const response = NextResponse.json({ success: true, previewRole: role }, { headers: { "Cache-Control": "private, no-store" } });
  if (role) {
    response.cookies.set(ROLE_PREVIEW_COOKIE, role, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 2 * 60 * 60,
    });
  } else {
    response.cookies.set(ROLE_PREVIEW_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  }
  return response;
}

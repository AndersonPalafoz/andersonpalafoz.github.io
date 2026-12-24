import { NextResponse } from "next/server";
import { and, isNull, ne, not, ilike, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { adminAuditLogs, users } from "@/drizzle/schema";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { escapeCsvCell } from "@/lib/csv";

export const dynamic = "force-dynamic";

/**
 * Exportação de usuários (só superadmin).
 * - SEM CPF: documento não sai em planilha; quem precisa conferir CPF
 *   usa a ficha individual, não um arquivo com todo mundo.
 * - Sem contas excluídas logicamente nem usuários técnicos externos.
 * - Auditoria obrigatória antes de entregar o arquivo (se o registro
 *   falhar, a exportação não sai), limite de uso e no-store.
 */
export async function GET() {
  try {
    const session = await requireSuperAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso restrito ao super-admin." }, { status: 403 });
    }

    const allowed = await allowLimitedRequest(
      "admin-export-users",
      String(session.user.id ?? session.user.email ?? "superadmin"),
      5,
    );
    if (!allowed) {
      return NextResponse.json(
        { error: "Muitas exportações em pouco tempo. Tente novamente mais tarde." },
        { status: 429, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const allUsers = await db
      .select({
        id: users.id,
        name: users.name,
        socialName: users.socialName,
        email: users.email,
        phone: users.phone,
        role: users.role,
        approvalStatus: users.approvalStatus,
        location: users.location,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(
        and(
          isNull(users.deletedAt),
          or(isNull(users.loginMethod), ne(users.loginMethod, "manual_external")),
          or(isNull(users.email), not(ilike(users.email, "%@external.placeholder"))),
        ),
      );

    await db.insert(adminAuditLogs).values({
      adminEmail: session.user.email || "superadministrador",
      action: "export_users",
      details: `Exportação CSV de usuários sem CPF: ${allUsers.length} conta(s) ativa(s).`,
    });

    const headers = ["ID", "Nome", "Nome Social", "Email", "Celular", "Papel", "Status de Aprovacao", "Localizacao", "Data de Cadastro"];
    const rows = allUsers.map((u) => [
      u.id,
      u.name || "",
      u.socialName || "",
      u.email || "",
      u.phone || "",
      u.role,
      u.approvalStatus,
      u.location || "",
      new Date(u.createdAt).toLocaleDateString("pt-BR"),
    ]);

    // BOM para o Excel em pt-BR abrir os acentos certos.
    const csvContent = "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.map(escapeCsvCell).join(","))].join("\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="alunos_e_usuarios_${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Erro ao exportar CSV de usuários:", error);
    return NextResponse.json(
      { error: "Erro interno ao gerar exportação CSV." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}

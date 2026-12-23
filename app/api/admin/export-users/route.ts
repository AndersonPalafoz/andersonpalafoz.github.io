import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { escapeCsvCell } from "@/lib/csv";

export const dynamic = "force-dynamic";


export async function GET() {
  try {
    const session = await requireSuperAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso restrito ao super-admin." }, { status: 403 });
    }

    const allUsers = await db.select().from(users);

    const headers = ["ID", "Nome", "Nome Social", "Email", "CPF", "Celular", "Papel", "Status de Aprovacao", "Localizacao", "Data de Cadastro"];
    const rows = allUsers.map((u) => [
      u.id,
      u.name || "",
      (u as any).socialName || "",
      u.email || "",
      (u as any).cpf || "",
      u.phone || "",
      u.role,
      u.approvalStatus,
      u.location || "",
      new Date(u.createdAt).toLocaleDateString("pt-BR"),
    ]);

    const csvContent = [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.map(escapeCsvCell).join(","))].join("\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="alunos_e_usuarios_${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    console.error("Erro ao exportar CSV de usuários:", error);
    return NextResponse.json({ error: "Erro interno ao gerar exportação CSV." }, { status: 500 });
  }
}

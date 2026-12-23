import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { materials, users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { hasMaterialAccess } from "@/lib/material-access";
import { materialDownloadPath } from "@/lib/material-download-token";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const materialId = Number(id);
    if (isNaN(materialId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const material = await db.query.materials.findFirst({
      where: eq(materials.id, materialId),
    });

    if (!material) {
      return NextResponse.json({ error: "Material não encontrado" }, { status: 404 });
    }

    const session = await getServerSession(authOptions);
    const foundUser = session?.user?.email
      ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) })
      : null;
    const user = foundUser && !foundUser.deletedAt && foundUser.approvalStatus === "approved" && !foundUser.mustChangePassword ? foundUser : null;

    if (await hasMaterialAccess(user ?? null, material)) {
      if (!material.fileUrl) {
        return NextResponse.json({ error: "Arquivo ainda não disponível para este material." }, { status: 404 });
      }
      await db.update(materials)
        .set({ downloads: (material.downloads || 0) + 1 })
        .where(eq(materials.id, materialId));
      // Nunca devolve a URL crua do arquivo: token assinado de 5 minutos para
      // o proxy desta mesma rota, que busca o arquivo na origem.
      return NextResponse.json({
        success: true,
        fileUrl: materialDownloadPath(material.id, user?.id ?? null),
      });
    }

    return NextResponse.json(
      { error: "Acesso negado. Este conteúdo pago requer autorização do administrador ou aquisição do curso correspondente." },
      { status: 403 }
    );
  } catch (error) {
    console.error("Erro ao processar download seguro:", error);
    return NextResponse.json({ error: "Erro interno no servidor" }, { status: 500 });
  }
}

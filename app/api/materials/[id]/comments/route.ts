import { NextResponse } from "next/server";
import { and, eq, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";
import { hasMaterialAccess } from "@/lib/material-access";
import { materialComments, materials, users } from "@/drizzle/schema";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";

/**
 * Comentários acompanham a visibilidade do material: material excluído
 * responde 404 e material privado só expõe/aceita comentários de quem tem
 * acesso verificável a ele (mesma regra de lib/material-access). Sem isso,
 * IDs sequenciais enumeravam comentários de material privado/rascunho.
 */
async function loadVisibleMaterial(materialId: number) {
  const material = await db.query.materials.findFirst({
    where: eq(materials.id, materialId),
  });
  if (!material || material.deletedAt) return null;
  if (material.isPublic) return material;
  const auth = await requireApprovedUser();
  if (!auth) return null;
  return (await hasMaterialAccess(auth.user, material)) ? material : null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const materialId = parseInt(resolvedParams.id);
    if (isNaN(materialId)) return NextResponse.json({ error: "ID de material inválido" }, { status: 400 });

    const material = await loadVisibleMaterial(materialId);
    if (!material) return NextResponse.json({ error: "Material não encontrado" }, { status: 404 });

    const rows = await db
      .select({
        id: materialComments.id,
        content: materialComments.content,
        parentId: materialComments.parentId,
        createdAt: materialComments.createdAt,
        user: {
          id: users.id,
          name: users.name,
          role: users.role,
          avatarUrl: users.avatarUrl,
        },
      })
      .from(materialComments)
      .innerJoin(users, eq(materialComments.userId, users.id))
      .where(eq(materialComments.materialId, materialId))
      .orderBy(desc(materialComments.createdAt));

    return NextResponse.json({ comments: rows });
  } catch (error) {
    console.error("Error loading comments:", error);
    return NextResponse.json({ error: "Falha ao carregar comentários" }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const user = auth.user;
    if (!(await allowLimitedRequest("material-comment-ip", getRequestIp(request.headers), 20))) return NextResponse.json({ error: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." }, { status: 429 });
    if (!(await allowLimitedRequest("material-comment-user", String(user.id), 10))) return NextResponse.json({ error: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." }, { status: 429 });

    const resolvedParams = await params;
    const materialId = parseInt(resolvedParams.id);
    if (isNaN(materialId)) return NextResponse.json({ error: "ID de material inválido" }, { status: 400 });

    const material = await db.query.materials.findFirst({
      where: eq(materials.id, materialId),
    });
    if (!material || material.deletedAt || !(await hasMaterialAccess(user, material))) {
      return NextResponse.json({ error: "Material não encontrado" }, { status: 404 });
    }

    const body = await request.json();
    const { content, parentId } = body;

    if (!content || typeof content !== "string" || content.trim().length === 0) {
      return NextResponse.json({ error: "O comentário não pode estar vazio" }, { status: 400 });
    }
    if (content.trim().length > 5000) {
      return NextResponse.json({ error: "O comentário deve ter no máximo 5000 caracteres" }, { status: 400 });
    }

    const parsedParentId = parentId ? parseInt(parentId) : null;
    if (parsedParentId !== null) {
      if (!Number.isInteger(parsedParentId) || parsedParentId <= 0) {
        return NextResponse.json({ error: "Comentário pai inválido" }, { status: 400 });
      }
      const parent = await db.query.materialComments.findFirst({
        where: and(
          eq(materialComments.id, parsedParentId),
          eq(materialComments.materialId, materialId),
        ),
        columns: { id: true },
      });
      if (!parent) {
        return NextResponse.json({ error: "Comentário pai inválido" }, { status: 400 });
      }
    }

    await db.insert(materialComments).values({
      materialId,
      userId: user.id,
      content: content.trim(),
      parentId: parsedParentId,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error posting comment:", error);
    return NextResponse.json({ error: "Falha ao enviar comentário" }, { status: 500 });
  }
}

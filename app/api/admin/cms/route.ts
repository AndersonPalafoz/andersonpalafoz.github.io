import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { siteContentBlocks, siteContentRevisions } from "@/drizzle/schema";
import { eq, desc } from "drizzle-orm";
import { getCmsBlockDefinition } from "@/lib/cms-blocks";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const session = await requireSuperAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const blockId = searchParams.get("blockId");

    if (blockId && !isNaN(Number(blockId))) {
      const revisions = await db.select()
        .from(siteContentRevisions)
        .where(eq(siteContentRevisions.blockId, Number(blockId)))
        .orderBy(desc(siteContentRevisions.createdAt));
      return NextResponse.json({ revisions });
    }

    const blocks = await db.select().from(siteContentBlocks).orderBy(desc(siteContentBlocks.updatedAt));
    return NextResponse.json({ blocks });
  } catch (error) {
    console.error("CMS GET error:", error);
    return NextResponse.json({ error: "Erro ao carregar conteúdos do CMS." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSuperAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
    }

    const body = await request.json();
    const { action, id, blockId, pageKey, sectionKey, title, content, status, contentType, orderIndex, tag } = body;
    const definition = getCmsBlockDefinition(pageKey, sectionKey);
    if ((pageKey || sectionKey) && !definition) {
      return NextResponse.json({ error: "CMS mínimo: só os blocos registrados e lidos pelo site são editáveis aqui. Editor de marca desativado: a logo atual não é alterada pelo CMS." }, { status: 400 });
    }
    if (definition && typeof content === "string" && content.trim().length > definition.maxLength) {
      return NextResponse.json({ error: `Texto longo demais para este bloco (máximo ${definition.maxLength} caracteres).` }, { status: 400 });
    }
    if (status !== undefined && status !== "published" && status !== "draft") {
      return NextResponse.json({ error: "Status inválido: use publicado ou rascunho." }, { status: 400 });
    }

    if (action === "restore" && blockId && id) {
      const rev = await db.query.siteContentRevisions.findFirst({
        where: eq(siteContentRevisions.id, Number(id)),
      });
      if (!rev) {
        return NextResponse.json({ error: "Versão de revisão não encontrada." }, { status: 404 });
      }
      const target = await db.query.siteContentBlocks.findFirst({
        where: eq(siteContentBlocks.id, Number(blockId)),
      });
      if (!target || !getCmsBlockDefinition(target.pageKey, target.sectionKey)) {
        return NextResponse.json({ error: "CMS mínimo: este bloco não é lido pelo site e não pode ser restaurado." }, { status: 400 });
      }
      const updated = await db.update(siteContentBlocks)
        .set({ title: rev.title, content: rev.content, status: rev.status, updatedAt: new Date() })
        .where(eq(siteContentBlocks.id, Number(blockId)))
        .returning();
      return NextResponse.json({ block: updated[0], message: "Versão anterior restaurada com sucesso!" });
    }

    if (action === "duplicate") {
      return NextResponse.json({ error: "Bloco do CMS é único e não pode ser duplicado: a cópia não seria lida pelo site." }, { status: 400 });
    }

    if (!pageKey || !sectionKey || !title || content === undefined) {
      return NextResponse.json({ error: "Preencha todos os campos obrigatórios do bloco." }, { status: 400 });
    }

    let existing = null;
    if (id && !isNaN(Number(id))) {
      existing = await db.query.siteContentBlocks.findFirst({
        where: eq(siteContentBlocks.id, Number(id)),
      });
    }

    if (!existing) {
      existing = await db.query.siteContentBlocks.findFirst({
        where: eq(siteContentBlocks.sectionKey, sectionKey),
      });
    }

    if (existing) {
      // Salvar revisão anterior no histórico
      await db.insert(siteContentRevisions).values({
        blockId: existing.id,
        title: existing.title,
        content: existing.content,
        status: existing.status,
        createdAt: new Date(),
      });

      const updated = await db.update(siteContentBlocks)
        .set({
          pageKey,
          sectionKey,
          title,
          content,
          status: status || "published",
          contentType: contentType || "text",
          orderIndex: orderIndex !== undefined ? Number(orderIndex) : 0,
          tag: tag || "Geral",
          updatedAt: new Date(),
        })
        .where(eq(siteContentBlocks.id, existing.id))
        .returning();
      return NextResponse.json({ block: updated[0], message: "Bloco atualizado com sucesso!" });
    } else {
      const created = await db.insert(siteContentBlocks)
        .values({
          pageKey,
          sectionKey,
          title,
          content,
          status: status || "published",
          contentType: contentType || "text",
          orderIndex: orderIndex !== undefined ? Number(orderIndex) : 0,
          tag: tag || "Geral",
          updatedAt: new Date(),
        })
        .returning();
      return NextResponse.json({ block: created[0], message: "Bloco criado com sucesso!" });
    }
  } catch (error) {
    console.error("CMS POST error:", error);
    return NextResponse.json({ error: "Erro ao salvar conteúdo no CMS." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireSuperAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id || isNaN(Number(id))) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    await db.delete(siteContentBlocks).where(eq(siteContentBlocks.id, Number(id)));
    return NextResponse.json({ success: true, message: "Bloco removido com sucesso." });
  } catch (error) {
    console.error("CMS DELETE error:", error);
    return NextResponse.json({ error: "Erro ao excluir bloco do CMS." }, { status: 500 });
  }
}

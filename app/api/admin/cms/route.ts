import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { siteContentBlocks, siteContentRevisions } from "@/drizzle/schema";
import { eq, desc } from "drizzle-orm";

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
    if (pageKey && sectionKey && (pageKey !== "home" || sectionKey !== "hero_title")) {
      return NextResponse.json({ error: "CMS mínimo: só o título principal da home é editável aqui, porque é o único bloco lido pelo site." }, { status: 400 });
    }
    if (pageKey === "brand" || sectionKey === "site_logo_url") {
      return NextResponse.json({ error: "Editor de marca desativado: a logo atual não é alterada pelo CMS." }, { status: 400 });
    }

    if (action === "restore" && blockId && id) {
      const rev = await db.query.siteContentRevisions.findFirst({
        where: eq(siteContentRevisions.id, Number(id)),
      });
      if (!rev) {
        return NextResponse.json({ error: "Versão de revisão não encontrada." }, { status: 404 });
      }
      const updated = await db.update(siteContentBlocks)
        .set({ title: rev.title, content: rev.content, status: rev.status, updatedAt: new Date() })
        .where(eq(siteContentBlocks.id, Number(blockId)))
        .returning();
      return NextResponse.json({ block: updated[0], message: "Versão anterior restaurada com sucesso!" });
    }

    if (action === "duplicate" && id) {
      const source = await db.query.siteContentBlocks.findFirst({
        where: eq(siteContentBlocks.id, Number(id)),
      });
      if (!source) {
        return NextResponse.json({ error: "Bloco original não encontrado." }, { status: 404 });
      }
      const duplicated = await db.insert(siteContentBlocks).values({
        pageKey: source.pageKey,
        sectionKey: `${source.sectionKey}_copy_${Date.now().toString().slice(-4)}`,
        title: `${source.title} (Cópia)`,
        content: source.content,
        status: source.status,
        contentType: source.contentType,
        orderIndex: source.orderIndex + 1,
        tag: source.tag,
        updatedAt: new Date(),
      }).returning();
      return NextResponse.json({ block: duplicated[0], message: "Bloco duplicado com sucesso!" });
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

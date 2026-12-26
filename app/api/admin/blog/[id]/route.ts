import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { articles } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { isStaticBlogSlug } from "@/lib/blog-admin-posts";
import { parseBlogPayload, publicationStatus } from "@/lib/blog-admin-editor";

// PUT /api/admin/blog/[id] - Editar postagem
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin();

    if (!session?.user) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = parseBlogPayload(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { title, slug, content, category, readingTime } = parsed.value;
    const { id } = await params;
    const postId = parseInt(id);
    if (!Number.isInteger(postId) || postId <= 0) {
      return NextResponse.json({ error: "Artigo não encontrado." }, { status: 404 });
    }

    // Verificar se post existe
    const existingPost = await db.query.articles.findFirst({
      where: eq(articles.id, postId),
    });

    if (!existingPost || existingPost.deletedAt) {
      return NextResponse.json(
        { error: "Artigo não encontrado." },
        { status: 404 }
      );
    }

    if (isStaticBlogSlug(slug) && existingPost.slug !== slug) {
      return NextResponse.json(
        { error: "Este slug já está publicado no código." },
        { status: 409 }
      );
    }

    // Verificar se novo slug ja existe (e nao eh o mesmo post)
    const slugExists = await db.query.articles.findFirst({
      where: eq(articles.slug, slug),
    });

    if (slugExists && slugExists.id !== postId) {
      return NextResponse.json(
        { error: "Já existe um artigo com este slug." },
        { status: 409 }
      );
    }

    const updatedPost = await db
      .update(articles)
      .set({
        title,
        slug,
        content,
        category,
        readingTime,
        ...(parsed.value.published !== undefined ? { published: parsed.value.published } : {}),
        updatedAt: new Date(),
      })
      .where(eq(articles.id, postId))
      .returning();

    return NextResponse.json({
      message: parsed.value.published === null ? "Artigo salvo como rascunho." : "Artigo atualizado com sucesso.",
      post: { ...updatedPost[0], source: "database", status: publicationStatus(updatedPost[0].published), isStaticSlug: isStaticBlogSlug(updatedPost[0].slug) },
    });
  } catch (error) {
    console.error("Error updating blog post:", error);
    return NextResponse.json(
      { error: "Não foi possível concluir a operação no blog." },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/blog/[id] - Deletar postagem
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin();

    if (!session?.user) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const { id } = await params;
    const postId = parseInt(id);
    if (!Number.isInteger(postId) || postId <= 0) return NextResponse.json({ error: "Artigo não encontrado." }, { status: 404 });

    // Verificar se post existe
    const existingPost = await db.query.articles.findFirst({
      where: eq(articles.id, postId),
    });

    if (!existingPost || existingPost.deletedAt) {
      return NextResponse.json(
        { error: "Artigo não encontrado." },
        { status: 404 }
      );
    }

    if (isStaticBlogSlug(existingPost.slug)) {
      return NextResponse.json(
        {
          error:
            "Este artigo também existe publicado no código; excluir a cópia do admin faria o original voltar. Remova-o do código para tirá-lo do blog.",
        },
        { status: 409 }
      );
    }

    await db.delete(articles).where(eq(articles.id, postId));

    return NextResponse.json({
      message: "Artigo excluído com sucesso.",
    });
  } catch (error) {
    console.error("Error deleting blog post:", error);
    return NextResponse.json(
      { error: "Não foi possível concluir a operação no blog." },
      { status: 500 }
    );
  }
}

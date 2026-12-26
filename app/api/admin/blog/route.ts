import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { articles } from "@/drizzle/schema";
import { desc, eq, isNull } from "drizzle-orm";
import { isStaticBlogSlug, mergeAdminBlogPosts } from "@/lib/blog-admin-posts";
import { parseBlogPayload, publicationStatus } from "@/lib/blog-admin-editor";

// GET /api/admin/blog - Listar banco + artigos editoriais publicados no código
export async function GET() {
  try {
    const session = await requireAdmin();

    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const databasePosts = await db.query.articles.findMany({
      where: isNull(articles.deletedAt),
      orderBy: desc(articles.createdAt),
    });

    return NextResponse.json({
      posts: mergeAdminBlogPosts(databasePosts).map((post) => ({
        id: post.id,
        title: post.title,
        slug: post.slug,
        category: post.category,
        content: post.content,
        published: post.published,
        readingTime: post.readingTime,
        createdAt: post.createdAt,
        source: post.source,
        status: post.status,
        isStaticSlug: post.isStaticSlug,
      })),
    });
  } catch (error) {
    console.error("Error fetching blog posts:", error);
    return NextResponse.json(
      { error: "Não foi possível carregar os artigos do blog." },
      { status: 500 },
    );
  }
}

// POST /api/admin/blog - Criar postagem ou importar artigo estático para edição
export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin();

    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = parseBlogPayload(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { title, slug, content, category, readingTime } = parsed.value;
    const published = parsed.value.published;
    const importStaticSlug = body?.importStaticSlug;

    const importingStaticPost =
      typeof importStaticSlug === "string" &&
      importStaticSlug === slug &&
      isStaticBlogSlug(slug);

    if (isStaticBlogSlug(slug) && !importingStaticPost) {
      return NextResponse.json(
        {
          error:
            "Este slug já está publicado no código. Edite o artigo existente para importá-lo ao admin.",
        },
        { status: 409 },
      );
    }

    const existingPost = await db.query.articles.findFirst({
      where: eq(articles.slug, slug),
    });

    if (existingPost && !existingPost.deletedAt) {
      return NextResponse.json(
        { error: "Já existe um artigo com este slug." },
        { status: 409 },
      );
    }

    const publishedDate = published === undefined ? new Date() : published;

    const values = {
      title,
      slug,
      content,
      category,
      readingTime,
      published: publishedDate,
      deletedAt: null,
    };

    const savedPost = existingPost
      ? (
          await db
            .update(articles)
            .set(values)
            .where(eq(articles.id, existingPost.id))
            .returning()
        )[0]
      : (await db.insert(articles).values(values).returning())[0];

    return NextResponse.json({
      message: importingStaticPost ? "Artigo importado para o admin." : publishedDate === null ? "Rascunho salvo." : publishedDate > new Date() ? "Artigo agendado." : "Artigo publicado.",
      post: {
        ...savedPost,
        source: "database",
        status: publicationStatus(savedPost.published),
        isStaticSlug: isStaticBlogSlug(savedPost.slug),
      },
    });
  } catch (error) {
    console.error("Error creating blog post:", error);
    return NextResponse.json(
      { error: "Não foi possível salvar o artigo." },
      { status: 500 },
    );
  }
}

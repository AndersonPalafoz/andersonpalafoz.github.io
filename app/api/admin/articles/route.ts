import { requireAdmin } from "@/lib/admin-auth";
import { NextRequest, NextResponse } from "next/server";
import { getArticles, createArticle, updateArticle, deleteArticle, publishArticle } from "@/lib/db";

export async function GET() {
  try {
    const session = await requireAdmin();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const articles = await getArticles();
    return NextResponse.json(articles);
  } catch (error) {
    console.error("Error fetching articles:", error);
    return NextResponse.json({ error: "Não foi possível carregar os artigos." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await request.json();
    const article = await createArticle(data);
    return NextResponse.json(article, { status: 201 });
  } catch (error) {
    console.error("Error creating article:", error);
    return NextResponse.json({ error: "Não foi possível criar o artigo." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, action, ...data } = await request.json();
    
    if (action === "publish") {
      const article = await publishArticle(id);
      return NextResponse.json(article);
    }

    const article = await updateArticle(id, data);
    return NextResponse.json(article);
  } catch (error) {
    console.error("Error updating article:", error);
    return NextResponse.json({ error: "Não foi possível atualizar o artigo." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const article = await deleteArticle(parseInt(id));
    return NextResponse.json(article);
  } catch (error) {
    console.error("Error deleting article:", error);
    return NextResponse.json({ error: "Não foi possível excluir o artigo." }, { status: 500 });
  }
}

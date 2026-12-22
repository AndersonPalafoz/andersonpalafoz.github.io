import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import {
  createArticleComment,
  getArticleComments,
} from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const articleId = parseInt(id, 10);
    if (isNaN(articleId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const comments = await getArticleComments(articleId);
    // O e-mail do comentarista nunca é exposto na leitura pública.
    const publicComments = comments.map(({ userEmail, ...comment }) => comment);
    return NextResponse.json({ comments: publicComments });
  } catch (error) {
    console.error("Erro ao buscar comentários:", error);
    return NextResponse.json({ error: "Erro interno ao buscar comentários" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const articleId = parseInt(id, 10);
    if (isNaN(articleId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    // Só usuário autenticado comenta: nome/e-mail arbitrários no corpo
    // permitiam personificação e spam anônimo. O autor é sempre o da sessão.
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "Faça login para comentar." },
        { status: 401 }
      );
    }
    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const user = auth.user;

    const ip = getRequestIp(request.headers);
    if (!(await allowLimitedRequest("article-comment-ip", ip, 20))) {
      return NextResponse.json(
        { error: "Muitos comentários em pouco tempo. Tente novamente mais tarde." },
        { status: 429 }
      );
    }
    if (!(await allowLimitedRequest("article-comment-user", String(user.id), 10))) {
      return NextResponse.json(
        { error: "Muitos comentários em pouco tempo. Tente novamente mais tarde." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { rating, comment } = body;

    if (!comment || typeof comment !== "string" || !comment.trim()) {
      return NextResponse.json({ error: "O comentário é obrigatório" }, { status: 400 });
    }
    if (comment.trim().length > 5000) {
      return NextResponse.json({ error: "O comentário deve ter no máximo 5000 caracteres" }, { status: 400 });
    }
    const parsedRating = rating === undefined || rating === null ? 5 : parseInt(rating, 10);
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      return NextResponse.json({ error: "A avaliação deve ser de 1 a 5 estrelas" }, { status: 400 });
    }

    const newComment = await createArticleComment({
      articleId,
      userName: user.name || "Aluno(a)",
      userEmail: user.email ?? undefined,
      rating: parsedRating,
      comment: comment.trim(),
    });

    return NextResponse.json({ success: true, comment: newComment[0] });
  } catch (error) {
    console.error("Erro ao salvar comentário:", error);
    return NextResponse.json({ error: "Erro interno ao salvar comentário" }, { status: 500 });
  }
}

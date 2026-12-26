import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { forumPosts } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { REPORT_REASONS } from "@/lib/forum-safety";

/**
 * Denúncia de tópico sem tabela nova (sem migração): registra na nota de
 * moderação e volta o tópico para "pending", saindo do fórum público até
 * revisão humana. Quem denunciou não é exposto ao autor.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "É necessário estar autenticado e aprovado para denunciar." }, { status: 403 });
    const { id } = await params;
    const postId = Number(id);
    if (!Number.isInteger(postId) || postId <= 0) return NextResponse.json({ error: "Tópico inválido." }, { status: 400 });
    const body = await request.json().catch(() => ({}));
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!REPORT_REASONS.includes(reason as (typeof REPORT_REASONS)[number])) {
      return NextResponse.json({ error: "Escolha um motivo de denúncia válido." }, { status: 400 });
    }
    if (!(await allowLimitedRequest("forum-report-user", String(auth.user.id), 10))) {
      return NextResponse.json({ error: "Muitas denúncias em pouco tempo. Tente novamente mais tarde." }, { status: 429 });
    }
    const post = await db.query.forumPosts.findFirst({ where: eq(forumPosts.id, postId) });
    if (!post || (post.status !== "approved" && post.status !== "resolved")) {
      return NextResponse.json({ error: "Tópico não encontrado." }, { status: 404 });
    }
    const stamp = new Date().toISOString();
    const note = `[DENÚNCIA ${stamp}] ${reason}. Aguardando revisão humana.`;
    await db.update(forumPosts).set({
      status: "pending",
      moderationNote: post.moderationNote ? `${post.moderationNote}\n${note}` : note,
      updatedAt: new Date(),
    }).where(eq(forumPosts.id, postId));
    return NextResponse.json({ message: "Denúncia registrada. O tópico saiu do ar até a revisão." });
  } catch (error) {
    console.error("Error reporting forum post:", error);
    return NextResponse.json({ error: "Não foi possível registrar a denúncia." }, { status: 500 });
  }
}

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Eye, EyeOff, Loader2, MessageCircle, RotateCcw, Send, Star, BookOpen, FileText, CheckCircle2, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ListPagination, useListPagination } from "@/components/list-pagination";

type Course = { id: number; title: string };
type Article = { id: number; title: string };
type Reply = { id: number; message: string; authorName: string; createdAt: string };
type Review = { id: number; rating: number; comment: string | null; authorName: string; createdAt: string; moderationStatus?: "visible" | "hidden" | "deleted"; replies: Reply[] };

export default function AdminReviewsPage() {
  const [mode, setMode] = useState<"courses" | "articles">("courses");
  const [courses, setCourses] = useState<Course[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [courseId, setCourseId] = useState("");
  const [articleId, setArticleId] = useState("");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [moderatingId, setModeratingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (selectedCourseId: string, selectedArticleId: string, signal?: AbortSignal) => {
    try {
      if (signal?.aborted) return;
      setLoadingReviews(Boolean(selectedCourseId || selectedArticleId));
      setError(null);
      
      if (mode === "courses") {
        const params = selectedCourseId ? `?courseId=${encodeURIComponent(selectedCourseId)}` : "";
        const response = await fetch(`/api/admin/reviews${params}`, { cache: "no-store", signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar as avaliações de cursos.");
        if (!signal?.aborted) {
          setCourses(data.courses || []);
          setReviews(data.reviews || []);
        }
      } else {
        const params = selectedArticleId ? `?articleId=${encodeURIComponent(selectedArticleId)}` : "";
        const response = await fetch(`/api/admin/article-reviews${params}`, { cache: "no-store", signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar os comentários do blog.");
        if (!signal?.aborted) {
          setArticles(data.articles || []);
          setReviews(data.reviews || []);
        }
      }
    } catch (cause) {
      if (!signal?.aborted) {
        const message = cause instanceof Error ? cause.message : "Não foi possível carregar os dados.";
        setError(message);
        setReviews([]);
        toast.error("Não foi possível carregar as avaliações e comentários.", { description: message });
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setLoadingReviews(false);
      }
    }
  }, [mode]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => { void loadData(courseId, articleId, controller.signal); }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [courseId, articleId, loadData]);

  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const moderateComment = async (reviewId: number, action: "hide" | "restore" | "delete") => {
    if (action === "delete") { setPendingDeleteId(reviewId); return; }
    await runModeration(reviewId, action);
  };
  const runModeration = async (reviewId: number, action: "hide" | "restore" | "delete") => {
    const selectedId = mode === "articles" ? articleId : "";
    if (!selectedId) { toast.error("Selecione um artigo antes de moderar."); return; }
    setModeratingId(reviewId);
    try {
      const response = await fetch("/api/admin/article-reviews", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ articleId: selectedId, reviewId, action }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível atualizar o comentário.");
      setReviews((current) => current.map((review) => review.id === reviewId ? { ...review, moderationStatus: data.comment.moderationStatus } : review));
      toast.success(action === "hide" ? "Comentário ocultado." : action === "delete" ? "Comentário excluído logicamente." : "Comentário restaurado.");
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : "Erro ao moderar comentário."); }
    finally { setModeratingId(null); }
  };

  const sendReply = async (reviewId: number) => {
    const message = (replyDrafts[reviewId] || "").trim();
    if (!message) { toast.error("Escreva uma resposta antes de enviar."); return; }
    if (mode === "courses" && !courseId) { toast.error("Selecione um curso persistido."); return; }
    if (mode === "articles" && !articleId) { toast.error("Selecione um artigo persistido."); return; }
    
    setSendingId(reviewId);
    try {
      const endpoint = mode === "courses" ? "/api/admin/reviews" : "/api/admin/article-reviews";
      const payloadKey = mode === "courses" ? { courseId, reviewId, message } : { articleId, reviewId, message };
      
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadKey),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível responder.");
      
      setReviews((current) => current.map((review) => review.id === reviewId ? { ...review, replies: [data.reply, ...review.replies] } : review));
      setReplyDrafts((current) => ({ ...current, [reviewId]: "" }));
      toast.success("Resposta enviada com selo oficial de professor e notificada.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Erro ao enviar resposta.");
    } finally {
      setSendingId(null);
    }
  };

  const pagination = useListPagination(reviews, 20, [mode, courseId, articleId]);

  return (
    <div className="min-h-screen bg-background pb-12 text-foreground">
      <header className="border-b border-border bg-card text-card-foreground">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <Link href="/admin" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-primary">
            <ChevronLeft size={16} /> Painel administrativo
          </Link>
          <p className="mt-4 section-kicker">Relacionamento e Moderação</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-foreground">Comentários e avaliações</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Eu filtro por curso ou artigo, leio o feedback dos alunos e respondo com o selo oficial de professor.
          </p>

          <div className="mt-6 flex gap-3 border-b border-border pb-px">
            <button
              type="button"
              aria-pressed={mode === "courses"} onClick={() => { setMode("courses"); setCourseId(""); setReviews([]); }}
              className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-4 py-2.5 text-base font-bold transition ${
                mode === "courses" ? "border-primary text-primary dark:text-brand-300" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <BookOpen size={16} /> Avaliações de Cursos
            </button>
            <button
              type="button"
              aria-pressed={mode === "articles"} onClick={() => { setMode("articles"); setArticleId(""); setReviews([]); }}
              className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-4 py-2.5 text-base font-bold transition ${
                mode === "articles" ? "border-primary text-primary dark:text-brand-300" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <FileText size={16} /> Comentários do Blog
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm text-card-foreground">
          {mode === "courses" ? (
            <div>
              <label htmlFor="filter-course" className="text-xs font-black uppercase tracking-widest text-muted-foreground">Filtrar por Curso</label>
              <select
                id="filter-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                disabled={loading}
                className="mt-2 h-12 w-full rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground outline-none focus:border-primary sm:max-w-xl"
              >
                <option value="">Selecione um curso para gerenciar avaliações</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="filter-article" className="text-xs font-black uppercase tracking-widest text-muted-foreground">Filtrar por Artigo do Blog</label>
              <select
                id="filter-article"
                value={articleId}
                onChange={(e) => setArticleId(e.target.value)}
                disabled={loading}
                className="mt-2 h-12 w-full rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground outline-none focus:border-primary sm:max-w-xl"
              >
                <option value="">Selecione um artigo para gerenciar comentários</option>
                {articles.map((a) => (
                  <option key={a.id} value={a.id}>{a.title}</option>
                ))}
              </select>
            </div>
          )}
        </section>

        {error && (
          <div role="alert" className="rounded-lg border border-primary/25 bg-primary/5 p-4 text-sm font-semibold text-brand-800 dark:bg-primary/15 dark:text-brand-300">
            {error}
            <button type="button" onClick={() => void loadData(courseId, articleId)} className="ml-3 inline-flex min-h-11 items-center px-2 font-bold underline">Tentar novamente</button>
          </div>
        )}

        {loading || loadingReviews ? (
          <div className="grid gap-4" aria-label="Carregando reviews e comentários" aria-busy="true">
            {[1, 2, 3].map((item) => (
              <div key={item} className="rounded-lg border border-border bg-card p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-3">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="h-4 w-28" />
                  </div>
                  <Skeleton className="h-8 w-24 rounded-lg" />
                </div>
                <Skeleton className="mt-5 h-4 w-full" />
                <Skeleton className="mt-2 h-4 w-4/5" />
                <div className="mt-6 flex gap-3 border-t border-border pt-4">
                  <Skeleton className="h-9 w-24 rounded-lg" />
                  <Skeleton className="h-9 w-24 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : (mode === "courses" && !courseId) || (mode === "articles" && !articleId) ? (
          <div className="empty-state p-12">
            <MessageCircle className="mx-auto text-muted-foreground/40" size={40} />
            <h2 className="mt-4 font-bold text-foreground">Selecione um item no filtro acima</h2>
            <p className="mt-1 text-sm text-muted-foreground">As interações reais e comentários cadastrados serão exibidos imediatamente.</p>
          </div>
        ) : reviews.length === 0 ? (
          <div className="empty-state p-12">
            <MessageCircle className="mx-auto text-muted-foreground/40" size={40} />
            <h2 className="mt-4 font-bold text-foreground">Nenhuma interação encontrada</h2>
            <p className="mt-1 text-sm text-muted-foreground">Não há comentários ou avaliações registrados para este item.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {pagination.pageItems.map((review) => (
              <article key={review.id} className="rounded-lg border border-border bg-card p-5 shadow-sm text-card-foreground">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="break-words font-black text-foreground">{review.authorName}</h2>
                    <time className="text-xs text-muted-foreground">{new Date(review.createdAt).toLocaleDateString("pt-BR")}</time>
                  </div>
                  {mode === "courses" && review.rating && (
                    <div className="flex items-center gap-1" aria-label={`${review.rating} de 5 estrelas`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star key={star} size={17} className={star <= review.rating ? "fill-warn-500 text-warn-500" : "text-border"} />
                      ))}
                    </div>
                  )}
                </div>

                {mode === "articles" && <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className={`rounded-lg px-3 py-1 text-[10px] font-black uppercase tracking-wide ${review.moderationStatus === "deleted" ? "bg-primary/10 text-brand-800 dark:bg-brand-950/50 dark:text-brand-300" : review.moderationStatus === "hidden" ? "bg-warn-100 text-warn-800 dark:bg-warn-950/50 dark:text-warn-300" : "bg-success-100 text-success-800 dark:bg-success-950/50 dark:text-success-300"}`}>{review.moderationStatus === "deleted" ? "Excluído" : review.moderationStatus === "hidden" ? "Oculto" : "Visível"}</span>
                  <button type="button" onClick={() => void moderateComment(review.id, review.moderationStatus === "hidden" ? "restore" : "hide")} disabled={moderatingId === review.id} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-bold text-foreground hover:bg-muted disabled:opacity-60">{review.moderationStatus === "hidden" ? <Eye size={14} /> : <EyeOff size={14} />}{review.moderationStatus === "hidden" ? "Restaurar" : "Ocultar"}</button>
                  {review.moderationStatus === "deleted" ? <button type="button" onClick={() => void moderateComment(review.id, "restore")} disabled={moderatingId === review.id} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-success-200 px-2.5 py-1.5 text-xs font-bold text-success-700 hover:bg-success-50 disabled:opacity-60"><RotateCcw size={14} /> Restaurar</button> : <button type="button" onClick={() => void moderateComment(review.id, "delete")} disabled={moderatingId === review.id} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-primary/25 px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-primary/5 disabled:opacity-60"><Trash2 size={14} /> Excluir</button>}
                </div>}
                {review.comment && (
                  <p className={`mt-4 break-words rounded-lg border p-4 text-sm leading-6 ${review.moderationStatus === "deleted" ? "border-primary/25 bg-primary/5 text-brand-900 line-through dark:bg-brand-950/20 dark:text-brand-300" : review.moderationStatus === "hidden" ? "border-warn-200 bg-warn-50/60 text-warn-900 dark:bg-warn-950/20 dark:text-warn-300" : "border-border/60 bg-background text-foreground"}`}>
                    {review.comment}
                  </p>
                )}

                <div className="mt-4 space-y-3">
                  {review.replies.map((reply) => (
                    <div key={reply.id} className="rounded-lg border-l-4 border-brand-500 bg-primary/5 dark:bg-brand-950/20 px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black uppercase tracking-wide text-primary dark:text-brand-300">{reply.authorName}</span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-0.5 text-[10px] font-black uppercase text-white shadow-sm">
                          <CheckCircle2 size={11} /> Resposta do Professor
                        </span>
                      </div>
                      <p className="mt-1.5 break-words text-sm leading-6 text-foreground">{reply.message}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <textarea
                    aria-label={`Resposta oficial para ${review.authorName}`}
                    value={replyDrafts[review.id] || ""}
                    onChange={(event) => setReplyDrafts((current) => ({ ...current, [review.id]: event.target.value }))}
                    rows={2}
                    maxLength={2000}
                    placeholder="Escreva uma resposta oficial com o selo de professor..."
                    className="min-h-20 flex-1 resize-y rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => void sendReply(review.id)}
                    disabled={sendingId === review.id}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-white transition hover:bg-[#8F0E15] disabled:opacity-60"
                  >
                    <Send size={16} />
                    {sendingId === review.id ? "Enviando..." : "Responder com Selo"}
                  </button>
                </div>
              </article>
            ))}
            <ListPagination {...pagination} onPageChange={pagination.setPage} itemLabel="avaliações e comentários" />
          </div>
        )}
      </div>
      <ConfirmDialog open={pendingDeleteId !== null} title="Excluir comentário?" description="Excluir este comentário logicamente? O histórico será preservado no painel, mas ele deixará de aparecer publicamente." confirmLabel="Excluir comentário" busyLabel="Excluindo…" busy={pendingDeleteId !== null && moderatingId === pendingDeleteId} onCancel={() => setPendingDeleteId(null)} onConfirm={() => { const reviewId = pendingDeleteId; setPendingDeleteId(null); if (reviewId !== null) void runModeration(reviewId, "delete"); }} />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Star, MessageSquare, Send, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

/**
 * Ilha cliente do artigo: progresso de leitura + avaliações/comentários.
 * O corpo do artigo vem pronto do servidor (BlogArticleBody); aqui só
 * busca /api/articles/${articleId}/comments, sem refazer o artigo.
 * Artigo estático (acceptsComments=false) mostra o aviso em vez do
 * formulário, porque o POST responderia 409.
 */

interface CommentReply {
  id: number;
  message: string;
  authorName: string;
  createdAt: string;
}

interface Comment {
  id: number;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
  replies?: CommentReply[];
}


export function BlogArticleComments({
  articleId,
  acceptsComments = true,
}: {
  articleId: number;
  acceptsComments?: boolean;
}) {
  const { data: session, status: sessionStatus } = useSession();
  // Sessão ainda resolvendo não é "deslogado": sem isso o bloco
  // "Faça login para comentar / Entrar" piscava para quem já está logado.
  const showSessionPlaceholder = sessionStatus === "loading" && !session;
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(acceptsComments);

  // Form states
  const [rating, setRating] = useState(5);
  const [commentText, setCommentText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    let ticking = false;
    function update() {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      setReadProgress(total > 0 ? Math.min(100, Math.round((window.scrollY / total) * 100)) : 0);
      ticking = false;
    }
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!acceptsComments) return;
    let cancelled = false;
    async function fetchComments() {
      try {
        const comRes = await fetch(`/api/articles/${articleId}/comments`);
        const comData = await comRes.json();
        if (!cancelled) setComments(comData.comments || []);
      } catch (err) {
        console.error("Erro ao carregar comentários:", err);
      } finally {
        if (!cancelled) setLoadingComments(false);
      }
    }
    fetchComments();
    return () => {
      cancelled = true;
    };
  }, [articleId, acceptsComments]);

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) {
      toast.error("Faça login para comentar.");
      return;
    }
    if (!commentText.trim()) {
      toast.error("Por favor, escreva seu comentário.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`/api/articles/${articleId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          comment: commentText,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        toast.success("Comentário e avaliação enviados com sucesso!");
        setComments([data.comment, ...comments]);
        setCommentText("");
      } else {
        toast.error(data.error || "Erro ao enviar comentário.");
      }
    } catch (err) {
      console.error("Erro ao enviar comentário:", err);
      toast.error("Erro ao enviar comentário.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Progresso de leitura da marca */}
      <div className="fixed inset-x-0 top-0 z-40 h-1.5 bg-[#0B1F3A]/10 dark:bg-white/15" aria-hidden="true">
        <div className="h-full bg-[#B5121B] transition-[width]" style={{ width: `${readProgress}%` }} />
      </div>

        {/* Seção de Comentários e Avaliações */}
        <section className="mt-4 border-t-4 border-double border-[#0B1F3A]/50 pt-10 dark:border-white/40">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-2xl font-bold text-foreground dark:text-foreground flex items-center gap-2">
              <MessageSquare className="text-primary dark:text-brand-300" size={24} />
              Avaliações e Comentários ({comments.length})
            </h3>
          </div>

          {acceptsComments ? (
            <>
          {/* Formulário de Envio */}
          <div className="mb-12 border-2 border-[#0B1F3A] bg-[#F4F6FA] p-6 shadow-[6px_6px_0_rgba(181,18,27,0.2)] dark:border-white/45 dark:bg-card md:p-8">
            <h4 className="text-lg font-bold text-foreground dark:text-foreground mb-2">Deixe sua avaliação e comentário</h4>
            <p className="text-base text-muted-foreground dark:text-muted-foreground mb-6">
              Me conta o que você achou do artigo — eu leio todos os comentários.
            </p>

            {showSessionPlaceholder ? (
              <div role="status" aria-busy="true" aria-label="Verificando sua sessão" className="rounded-lg border border-border bg-white p-5 dark:bg-card">
                <div aria-hidden="true" className="h-11 w-40 max-w-full rounded-lg bg-muted motion-safe:animate-pulse" />
                <span className="sr-only">Verificando sua sessão…</span>
              </div>
            ) : !session ? (
              <div className="rounded-lg border border-border bg-white p-5 text-base text-muted-foreground dark:bg-card">
                <p className="font-bold text-foreground dark:text-foreground">Faça login para comentar</p>
                <p className="mt-1">Os comentários são identificados com a sua conta — sem nome ou e-mail avulso.</p>
                <Link href="/login" className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-base font-bold text-white transition hover:bg-primary/90 dark:bg-[#B5121B]">Entrar</Link>
              </div>
            ) : (
            <form onSubmit={handleCommentSubmit} className="space-y-4">
              <p className="text-base text-muted-foreground dark:text-muted-foreground">Comentando como <strong className="text-foreground dark:text-foreground">{session.user?.name || session.user?.email}</strong></p>

              <div>
                <label className="block text-base font-semibold uppercase text-muted-foreground dark:text-muted-foreground mb-1">Avaliação por Estrelas</label>
                <div className="flex items-center gap-2 py-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setRating(star)}
                      aria-label={`Avaliar com ${star} estrelas`} aria-pressed={rating === star} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-1 transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <Star
                        size={28}
                        className={star <= rating ? "fill-amber-500 text-amber-500" : "text-muted-foreground dark:text-muted-foreground"}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-base font-semibold text-foreground dark:text-muted-foreground">{rating} de 5 estrelas</span>
                </div>
              </div>

              <div>
                <label className="block text-base font-semibold uppercase text-muted-foreground dark:text-muted-foreground mb-1">Seu Comentário *</label>
                <textarea
                  required
                  rows={4}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Escreva sua reflexão, dúvida ou contribuição sobre o artigo..."
                  className="w-full p-4 rounded-lg border border-border dark:border-border bg-white dark:bg-card outline-none focus:border-primary text-base transition resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="bg-primary hover:bg-primary/90 text-white font-semibold px-6 py-3 rounded-lg flex items-center justify-center gap-2 transition disabled:opacity-50 dark:bg-[#B5121B]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" size={18} />
                    <span>Enviando...</span>
                  </>
                ) : (
                  <>
                    <Send size={18} />
                    <span>Publicar Comentário</span>
                  </>
                )}
              </button>
            </form>
            )}
          </div>

            </>
          ) : (
            <>
          {/* Artigo estático (publicado por código) não aceita comentário:
              sem linha no banco, não há FK para article_comments. */}
          <div className="mb-12 border-2 border-[#0B1F3A] bg-[#F4F6FA] p-6 shadow-[6px_6px_0_rgba(181,18,27,0.2)] dark:border-white/45 dark:bg-card md:p-8">
            <p className="text-base text-muted-foreground dark:text-muted-foreground">
              Comentários indisponíveis neste artigo. Fale comigo pelo WhatsApp ou pela página de contato.
            </p>
            <Link href="/contato" className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-base font-bold text-white transition hover:bg-primary/90 dark:bg-[#B5121B]">Ir para contato</Link>
          </div>

            </>
          )}

          {/* Lista de Comentários */}
          {loadingComments ? (
            <div className="text-center py-8 text-muted-foreground dark:text-muted-foreground">Carregando comentários...</div>
          ) : comments.length === 0 ? (
            <div className="border-2 border-dashed border-[#0B1F3A]/40 bg-[#F4F6FA] py-12 text-center dark:border-white/35 dark:bg-card">
              <MessageSquare size={48} className="mx-auto text-muted-foreground dark:text-muted-foreground mb-3" />
              <p className="text-muted-foreground dark:text-muted-foreground font-medium">Nenhum comentário ainda.</p>
              <p className="text-base text-muted-foreground dark:text-muted-foreground mt-1">Seja o primeiro a avaliar e comentar este artigo!</p>
            </div>
          ) : (
            <div className="space-y-6">
              {comments.map((c) => (
                <div key={c.id} className="space-y-3 border-2 border-[#0B1F3A]/70 bg-white p-6 shadow-[5px_5px_0_rgba(11,31,58,0.14)] transition hover:border-primary dark:border-white/40 dark:bg-card">
                  <div className="flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-foreground dark:text-foreground">{c.userName}</h5>
                      <span className="text-base text-muted-foreground dark:text-muted-foreground">
                        {new Date(c.createdAt).toLocaleDateString("pt-BR", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={16}
                          className={star <= c.rating ? "fill-amber-500 text-amber-500" : "text-border dark:text-muted-foreground"}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-foreground dark:text-muted-foreground text-base leading-relaxed">{c.comment}</p>
                  {(c.replies || []).length > 0 && (
                    <div className="mt-5 space-y-3 border-l-4 border-primary pl-4">
                      {(c.replies || []).map((reply) => (
                        <div key={reply.id} className="rounded-lg bg-primary/5 p-4 dark:bg-brand-950/20">
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-base text-primary dark:text-brand-300">{reply.authorName}</strong>
                            <span className="inline-flex items-center gap-1 rounded-lg bg-primary px-2 py-0.5 text-base font-black uppercase tracking-wide text-white dark:bg-[#B5121B]"><CheckCircle2 size={11} /> Resposta do Professor</span>
                            <time className="text-base text-muted-foreground dark:text-muted-foreground">{new Date(reply.createdAt).toLocaleDateString("pt-BR")}</time>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap text-base leading-6 text-foreground dark:text-muted-foreground">{reply.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
    </>
  );
}

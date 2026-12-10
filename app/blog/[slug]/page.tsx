"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { BookOpen, Calendar, Clock, Star, MessageSquare, Send, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { BlogMarkdownContent } from "@/components/blog-markdown-content";

interface CommentReply {
  id: number;
  message: string;
  authorName: string;
  createdAt: string;
}

interface Comment {
  id: number;
  userName: string;
  userEmail?: string;
  rating: number;
  comment: string;
  createdAt: string;
  replies?: CommentReply[];
}

export default function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [article, setArticle] = useState<any>(null);
  const [loadingArticle, setLoadingArticle] = useState(true);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);

  // Form states
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [rating, setRating] = useState(5);
  const [commentText, setCommentText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function fetchArticleAndComments() {
      try {
        setLoadingArticle(true);
        const res = await fetch("/api/articles");
        const data = await res.json();
        const found = (data.articles || []).find((a: any) => a.slug === slug);
        setArticle(found || null);

        if (found) {
          const comRes = await fetch(`/api/articles/${found.id}/comments`);
          const comData = await comRes.json();
          setComments(comData.comments || []);
        }
      } catch (err) {
        console.error("Erro ao carregar artigo:", err);
      } finally {
        setLoadingArticle(false);
        setLoadingComments(false);
      }
    }
    fetchArticleAndComments();
  }, [slug]);

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim() || !commentText.trim()) {
      toast.error("Por favor, preencha seu nome e seu comentário.");
      return;
    }

    if (!article) return;

    try {
      setSubmitting(true);
      const res = await fetch(`/api/articles/${article.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userName,
          userEmail,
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

  if (loadingArticle) {
    return (
      <div className="min-h-screen bg-white dark:bg-card flex items-center justify-center">
        <div className="flex items-center gap-2 text-primary">
          <Loader2 className="animate-spin" size={24} />
          <span>Carregando artigo...</span>
        </div>
      </div>
    );
  }

  if (!article || !article.published) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/60 p-4 dark:bg-background">
        <EmptyState
          icon={<BookOpen size={24} aria-hidden="true" />}
          title="Artigo não encontrado"
          description="O artigo solicitado pode ter sido removido ou não está publicado."
          action={
            <Link href="/blog" className="btn-primary inline-flex min-h-12 items-center justify-center">
              ← Voltar para o Blog
            </Link>
          }
          className="w-full max-w-xl px-6 py-12 text-center"
        />
      </div>
    );
  }

  const publishedDate = new Date(article.published).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const averageRating = comments.length > 0
    ? (comments.reduce((acc, c) => acc + c.rating, 0) / comments.length).toFixed(1)
    : null;

  return (
    <main className="min-h-screen bg-muted/60 text-foreground dark:bg-background dark:text-foreground">
      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <Breadcrumbs
          items={[
            { label: "Blog", href: "/blog" },
            { label: article.title, href: `/blog/${article.slug}` },
          ]}
        />

        <article className="mt-8">
          {article.category && (
            <span className="inline-flex rounded-full border border-border bg-muted px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-primary dark:border-border dark:bg-card dark:text-brand-300">
              {article.category}
            </span>
          )}

          <h1 className="text-4xl md:text-5xl font-bold mb-6 text-foreground dark:text-foreground leading-tight">
            {article.title}
          </h1>

          <div className="flex flex-wrap items-center gap-6 text-muted-foreground dark:text-muted-foreground mb-8 text-sm border-b border-border dark:border-border pb-6">
            <div className="flex items-center gap-2">
              <Calendar size={16} className="text-primary" />
              <span>{publishedDate}</span>
            </div>
            {article.readingTime && (
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-primary" />
                <span>{article.readingTime} min de leitura</span>
              </div>
            )}
            {comments.length > 0 ? (
              <div className="flex items-center gap-1.5 text-warn-500 font-semibold bg-warn-50 px-3 py-1 rounded-full text-xs">
                <Star size={14} className="fill-amber-500 text-amber-500" />
                <span>{averageRating} ({comments.length} {comments.length === 1 ? "avaliação" : "avaliações"})</span>
              </div>
            ) : (
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">Sem avaliações ainda</span>
            )}
          </div>

          <BlogMarkdownContent markdown={article.content} className="prose prose-stone mb-12 max-w-none text-lg leading-relaxed text-muted-foreground dark:prose-invert dark:text-muted-foreground prose-headings:text-foreground prose-a:text-primary prose-blockquote:border-primary/40" />
        </article>

        {/* Seção de Comentários e Avaliações */}
        <section className="mt-16 pt-12 border-t border-border dark:border-border">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-2xl font-bold text-foreground dark:text-foreground flex items-center gap-2">
              <MessageSquare className="text-primary" size={24} />
              Avaliações e Comentários ({comments.length})
            </h3>
          </div>

          {/* Formulário de Envio */}
          <div className="bg-muted/60 dark:bg-card/60 border border-border dark:border-border p-6 md:p-8 rounded-2xl mb-12 shadow-sm">
            <h4 className="text-lg font-bold text-foreground dark:text-foreground mb-2">Deixe sua avaliação e comentário</h4>
            <p className="text-sm text-muted-foreground dark:text-muted-foreground mb-6">
              Me conta o que você achou do artigo — eu leio todos os comentários.
            </p>

            <form onSubmit={handleCommentSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-muted-foreground dark:text-muted-foreground mb-1">Seu Nome *</label>
                  <input
                    type="text"
                    required
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="Ex: Maria Silva"
                    className="w-full h-11 px-4 rounded-xl border border-border dark:border-border bg-white dark:bg-card outline-none focus:border-primary text-sm transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-muted-foreground dark:text-muted-foreground mb-1">Seu E-mail (opcional)</label>
                  <input
                    type="email"
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    placeholder="seu.email@exemplo.com"
                    className="w-full h-11 px-4 rounded-xl border border-border dark:border-border bg-white dark:bg-card outline-none focus:border-primary text-sm transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground dark:text-muted-foreground mb-1">Avaliação por Estrelas</label>
                <div className="flex items-center gap-2 py-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setRating(star)}
                      aria-label={`Avaliar com ${star} estrelas`} aria-pressed={rating === star} className="rounded-full p-1 transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <Star
                        size={28}
                        className={star <= rating ? "fill-amber-500 text-amber-500" : "text-muted-foreground dark:text-muted-foreground"}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-sm font-semibold text-foreground dark:text-muted-foreground">{rating} de 5 estrelas</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-muted-foreground dark:text-muted-foreground mb-1">Seu Comentário *</label>
                <textarea
                  required
                  rows={4}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Escreva sua reflexão, dúvida ou contribuição sobre o artigo..."
                  className="w-full p-4 rounded-xl border border-border dark:border-border bg-white dark:bg-card outline-none focus:border-primary text-sm transition resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="bg-primary hover:bg-primary/90 text-white font-semibold px-6 py-3 rounded-full flex items-center justify-center gap-2 transition disabled:opacity-50"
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
          </div>

          {/* Lista de Comentários */}
          {loadingComments ? (
            <div className="text-center py-8 text-muted-foreground dark:text-muted-foreground">Carregando comentários...</div>
          ) : comments.length === 0 ? (
            <div className="text-center py-12 bg-muted/60 dark:bg-card/60 rounded-2xl border border-border dark:border-border">
              <MessageSquare size={48} className="mx-auto text-muted-foreground dark:text-muted-foreground mb-3" />
              <p className="text-muted-foreground dark:text-muted-foreground font-medium">Nenhum comentário ainda.</p>
              <p className="text-sm text-muted-foreground dark:text-muted-foreground mt-1">Seja o primeiro a avaliar e comentar este artigo!</p>
            </div>
          ) : (
            <div className="space-y-6">
              {comments.map((c) => (
                <div key={c.id} className="bg-white dark:bg-card border border-border dark:border-border p-6 rounded-2xl shadow-sm space-y-3 transition hover:border-primary/25">
                  <div className="flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-foreground dark:text-foreground">{c.userName}</h5>
                      <span className="text-xs text-muted-foreground dark:text-muted-foreground">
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
                  <p className="text-foreground dark:text-muted-foreground text-sm leading-relaxed">{c.comment}</p>
                  {(c.replies || []).length > 0 && (
                    <div className="mt-5 space-y-3 border-l-4 border-primary pl-4">
                      {(c.replies || []).map((reply) => (
                        <div key={reply.id} className="rounded-xl bg-primary/5 p-4 dark:bg-brand-950/20">
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-sm text-primary dark:text-brand-300">{reply.authorName}</strong>
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white"><CheckCircle2 size={11} /> Resposta do Professor</span>
                            <time className="text-xs text-muted-foreground dark:text-muted-foreground">{new Date(reply.createdAt).toLocaleDateString("pt-BR")}</time>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground dark:text-muted-foreground">{reply.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

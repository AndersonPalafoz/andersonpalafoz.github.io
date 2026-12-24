"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { useSession } from "next-auth/react";
import { ArrowLeft, BookOpen, Calendar, Clock, ListOrdered, Star, MessageSquare, Send, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { BlogMarkdownContent, articleHeadings } from "@/components/blog-markdown-content";
import { BlogCover } from "@/components/blog-cover";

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

export default function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { data: session } = useSession();
  const [article, setArticle] = useState<any>(null);
  const [loadingArticle, setLoadingArticle] = useState(true);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);

  // Form states
  const [rating, setRating] = useState(5);
  const [commentText, setCommentText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    function onScroll() {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      setReadProgress(total > 0 ? Math.min(100, Math.round((window.scrollY / total) * 100)) : 0);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    async function fetchArticleAndComments() {
      try {
        setLoadingArticle(true);
        const res = await fetch(`/api/articles?slug=${encodeURIComponent(slug)}`);
        const data = await res.json();
        const found = res.ok ? data.article : null;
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
    if (!session) {
      toast.error("Faça login para comentar.");
      return;
    }
    if (!commentText.trim()) {
      toast.error("Por favor, escreva seu comentário.");
      return;
    }

    if (!article) return;

    try {
      setSubmitting(true);
      const res = await fetch(`/api/articles/${article.id}/comments`, {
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

  if (loadingArticle) {
    return (
      <div className="min-h-screen bg-white dark:bg-card flex items-center justify-center">
        <div className="flex items-center gap-2 text-primary dark:text-brand-300">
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

  const headings = articleHeadings(article.content || "");

  return (
    <div className="min-h-screen bg-white text-foreground dark:bg-background">
      {/* Progresso de leitura da marca */}
      <div className="fixed inset-x-0 top-0 z-40 h-1.5 bg-[#0B1F3A]/10 dark:bg-white/15" aria-hidden="true">
        <div className="h-full bg-[#B5121B] transition-[width]" style={{ width: `${readProgress}%` }} />
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 pt-8 md:px-8 lg:px-16">
        <Breadcrumbs
          items={[
            { label: "Blog", href: "/blog" },
            { label: article.title, href: `/blog/${article.slug}` },
          ]}
        />
      </div>

      {/* Capa editorial do artigo: mesma capa tipográfica da listagem. */}
      <header className="mx-auto w-full max-w-7xl px-4 pt-6 md:px-8 lg:px-16">
        <div className="grid overflow-hidden border-2 border-[#0B1F3A] bg-white shadow-[8px_8px_0_rgba(181,18,27,0.22)] dark:border-white/50 dark:bg-card lg:grid-cols-2">
          <BlogCover slug={article.slug} title={article.title} category={article.category} size="hero" className="min-h-72 lg:aspect-auto lg:min-h-full" />
          <div className="flex flex-col justify-center gap-5 p-6 sm:p-10">
            <p className="flex flex-wrap items-center gap-3 text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">
              <span>{article.category || "Blog"}</span>
              <span aria-hidden="true">/</span>
              <span className="text-muted-foreground">Anderson Palafoz</span>
            </p>
            <h1 className="text-4xl font-black leading-[1.02] text-[#0B1F3A] dark:text-white sm:text-5xl">
              {article.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t-4 border-double border-[#0B1F3A]/50 pt-5 text-base font-bold text-muted-foreground dark:border-white/40">
              <span className="inline-flex items-center gap-2">
                <Calendar size={17} className="text-primary dark:text-brand-300" aria-hidden="true" />
                {publishedDate}
              </span>
              {article.readingTime && (
                <span className="inline-flex items-center gap-2">
                  <Clock size={17} className="text-primary dark:text-brand-300" aria-hidden="true" />
                  {article.readingTime} min de leitura
                </span>
              )}
              {comments.length > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <Star size={16} className="fill-amber-500 text-amber-500" aria-hidden="true" />
                  {averageRating} ({comments.length} {comments.length === 1 ? "avaliação" : "avaliações"})
                </span>
              ) : (
                <span>Sem avaliações ainda</span>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 md:px-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:px-16">
        {headings.length > 1 && (
          <nav aria-label="Sumário do artigo" className="lg:sticky lg:top-24 lg:self-start">
            <div className="border-2 border-[#0B1F3A] bg-[#F4F6FA] p-5 shadow-[6px_6px_0_rgba(11,31,58,0.16)] dark:border-white/45 dark:bg-card">
              <p className="flex items-center gap-2 text-base font-black uppercase tracking-[0.14em] text-primary dark:text-brand-300">
                <ListOrdered size={18} aria-hidden="true" /> Neste artigo
              </p>
              <ol className="mt-4 space-y-1">
                {headings.map((heading, index) => (
                  <li key={heading.id}>
                    <a
                      href={`#${heading.id}`}
                      className="flex min-h-11 items-start gap-3 px-2 py-2 text-base font-bold leading-6 text-[#0B1F3A] underline-offset-4 hover:text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-white dark:hover:text-brand-300"
                    >
                      <span className="font-black text-primary dark:text-brand-300">{String(index + 1).padStart(2, "0")}</span>
                      <span>{heading.label}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </nav>
        )}

        <article className="min-w-0 max-w-3xl">
          <BlogMarkdownContent markdown={article.content} className="blog-article-body mb-12" />

          {/* Assinatura do professor + próximos passos já existentes no site. */}
          <footer className="border-y-4 border-double border-[#0B1F3A] py-7 dark:border-white/60">
            <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">
              Escrito por
            </p>
            <p className="mt-2 text-2xl font-black italic text-[#0B1F3A] dark:text-white">Anderson Palafoz</p>
            <p className="mt-2 max-w-2xl text-base leading-7 text-muted-foreground">
              Professor de inglês licenciado pela UFBA. Quer treinar falando, com correção na hora?
              Agende a experimental gratuita de cerca de 30 minutos — sem compromisso de fechar pacote.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/contato#experimental" className="btn-primary inline-flex min-h-12 items-center justify-center px-6 text-base">
                Agendar experimental
              </Link>
              <Link href="/materiais" className="btn-secondary inline-flex min-h-12 items-center justify-center px-6 text-base">
                Ver materiais
              </Link>
              <Link href="/blog" className="inline-flex min-h-12 items-center justify-center gap-2 px-2 text-base font-black text-primary underline decoration-2 underline-offset-4 dark:text-brand-300">
                <ArrowLeft size={18} aria-hidden="true" /> Voltar ao índice
              </Link>
            </div>
          </footer>
        </article>
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-8 lg:px-16">
        <div className="max-w-3xl lg:ml-[18.5rem]">
        {/* Seção de Comentários e Avaliações */}
        <section className="mt-4 border-t-4 border-double border-[#0B1F3A]/50 pt-10 dark:border-white/40">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-2xl font-bold text-foreground dark:text-foreground flex items-center gap-2">
              <MessageSquare className="text-primary dark:text-brand-300" size={24} />
              Avaliações e Comentários ({comments.length})
            </h3>
          </div>

          {/* Formulário de Envio */}
          <div className="mb-12 border-2 border-[#0B1F3A] bg-[#F4F6FA] p-6 shadow-[6px_6px_0_rgba(181,18,27,0.2)] dark:border-white/45 dark:bg-card md:p-8">
            <h4 className="text-lg font-bold text-foreground dark:text-foreground mb-2">Deixe sua avaliação e comentário</h4>
            <p className="text-base text-muted-foreground dark:text-muted-foreground mb-6">
              Me conta o que você achou do artigo — eu leio todos os comentários.
            </p>

            {!session ? (
              <div className="rounded-lg border border-border bg-white p-5 text-base text-muted-foreground dark:bg-card">
                <p className="font-bold text-foreground dark:text-foreground">Faça login para comentar</p>
                <p className="mt-1">Os comentários são identificados com a sua conta — sem nome ou e-mail avulso.</p>
                <Link href="/login" className="mt-3 inline-block rounded-lg bg-primary px-4 py-2 text-base font-bold text-white transition hover:bg-primary/90 dark:bg-[#B5121B]">Entrar</Link>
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
        </div>
      </div>
    </div>
  );
}

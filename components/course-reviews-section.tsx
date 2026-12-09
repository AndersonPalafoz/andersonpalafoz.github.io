'use client';

import { useState } from "react";
import { Star, MessageSquare, Send, Check } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

interface Review {
  id: string;
  author: string;
  rating: number;
  comment: string;
  createdAt: string;
}

interface CourseReviewsProps {
  courseId: number;
}

export function CourseReviewsSection({ courseId: _courseId }: CourseReviewsProps) {
  // Sem avaliações semeadas: a lista começa vazia e só mostra avaliações
  // enviadas de verdade pelo formulário abaixo.
  const [reviews, setReviews] = useState<Review[]>([]);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim() || !authorName.trim()) return;

    const newReview: Review = {
      id: Date.now().toString(),
      author: authorName,
      rating,
      comment,
      createdAt: "Agora mesmo"
    };

    setReviews([newReview, ...reviews]);
    setComment("");
    setAuthorName("");
    setToastMessage("Avaliação enviada com sucesso!");
    setTimeout(() => setToastMessage(null), 3500);
  };

  const avgRating = reviews.length > 0 ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1) : "—";

  return (
    <div className="surface-card space-y-8 p-8 font-sans">
      {toastMessage && (
        <aside aria-label="Notificação" className="fixed bottom-6 right-6 z-50 bg-[#333333] text-white px-4 py-3 rounded-2xl shadow-2xl text-xs font-bold flex items-center gap-3 border border-[#333333]">
          <Check size={16} className="text-success-400 shrink-0" />
          <span>{toastMessage}</span>
        </aside>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border dark:border-border pb-6">
        <div>
          <h3 className="text-2xl font-black text-foreground dark:text-foreground flex items-center gap-2">
            <MessageSquare className="text-primary" size={24} /> Avaliações e Feedbacks dos Alunos
          </h3>
          <p className="text-xs text-muted-foreground mt-1">Compartilhe sua experiência com este curso.</p>
        </div>
        <div className="flex items-center gap-2 bg-primary/5 dark:bg-brand-950/60 border border-primary/25 dark:border-brand-900/50 px-4 py-2 rounded-2xl">
          <Star size={18} className="fill-amber-500 text-amber-500" />
          <span className="text-lg font-black text-foreground dark:text-foreground">{avgRating}</span>
          <span className="text-xs font-bold text-muted-foreground">{reviews.length === 0 ? "Seja o primeiro a avaliar" : `(${reviews.length} ${reviews.length === 1 ? "avaliação" : "avaliações"})`}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-muted/60 dark:bg-muted/60 p-6 rounded-2xl border border-border dark:border-border space-y-4">
          <h4 className="text-sm font-black text-foreground dark:text-foreground">Deixe sua Avaliação</h4>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-muted-foreground dark:text-muted-foreground mb-1">Seu Nome</label>
              <input
                type="text"
                required
                placeholder="Ex: João da Silva"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full bg-white dark:bg-card border border-border dark:border-border rounded-xl px-4 py-2.5 text-xs font-bold text-foreground dark:text-muted-foreground focus:outline-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted-foreground dark:text-muted-foreground mb-1">Nota (1 a 5 Estrelas)</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1 text-muted-foreground hover:scale-110 transition"
                  >
                    <Star size={24} className={star <= rating ? "fill-amber-500 text-amber-500" : "text-muted-foreground"} />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-muted-foreground dark:text-muted-foreground mb-1">Seu Comentário ou Feedback</label>
              <textarea
                required
                rows={3}
                placeholder="O que você achou do conteúdo, da metodologia e dos materiais?"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full bg-white dark:bg-card border border-border dark:border-border rounded-xl px-4 py-2.5 text-xs font-bold text-foreground dark:text-muted-foreground focus:outline-primary"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-primary hover:bg-primary/90 text-white font-black text-xs py-3 rounded-xl shadow-sm transition flex items-center justify-center gap-2"
            >
              <Send size={14} /> Publicar Avaliação
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h4 className="text-sm font-black text-foreground dark:text-foreground">Comentários Recentes</h4>
          {reviews.length === 0 ? (
            <EmptyState
              icon={<MessageSquare size={24} aria-hidden="true" />}
              title="Ainda não há avaliações para este curso."
              description="Seja o primeiro a compartilhar sua experiência no formulário ao lado."
              className="p-8 text-center"
            />
          ) : reviews.map((rev) => (
            <div key={rev.id} className="p-5 rounded-2xl border border-border dark:border-border bg-white dark:bg-card space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-full bg-primary/10 dark:bg-brand-950 text-primary dark:text-brand-400 font-black text-xs flex items-center justify-center">
                    {rev.author.charAt(0)}
                  </div>
                  <span className="text-xs font-bold text-foreground dark:text-foreground">{rev.author}</span>
                </div>
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={14} className={i < rev.rating ? "fill-amber-500 text-amber-500" : "text-border"} />
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted-foreground dark:text-muted-foreground leading-relaxed">{rev.comment}</p>
              <p className="text-[10px] text-muted-foreground">{rev.createdAt}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

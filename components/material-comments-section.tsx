"use client";

import { isTeacherOrAdminRole } from "@/lib/role-capabilities";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { MessageSquare, Send, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";

interface CommentUser {
  id: number;
  name: string | null;
  role: string;
  avatarUrl: string | null;
}

interface CommentItem {
  id: number;
  content: string;
  parentId: number | null;
  createdAt: string;
  user: CommentUser;
}

export function MaterialCommentsSection({ materialId }: { materialId: number }) {
  const { data: session } = useSession();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadComments = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/materials/${materialId}/comments`, { cache: "no-store", signal });
      const data = await res.json();
      if (!signal?.aborted && res.ok && data.comments) setComments(data.comments);
    } catch {
      // Ignorar erro de rede silenciosamente; cancelamentos são esperados ao trocar de material.
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [materialId]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => { void loadComments(controller.signal); }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadComments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    if (!session) {
      toast.error("Você precisa estar conectado para enviar dúvidas.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/materials/${materialId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newComment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao enviar comentário");
      setNewComment("");
      toast.success("Dúvida enviada com sucesso ao professor!");
      await loadComments();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao enviar comentário.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-12 border-t border-border dark:border-border pt-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 dark:bg-brand-950/60 text-primary dark:text-brand-300">
          <MessageSquare size={20} />
        </div>
        <div>
          <h2 className="text-xl font-black text-foreground dark:text-foreground">Dúvidas e Comentários</h2>
          <p className="text-xs text-muted-foreground dark:text-muted-foreground">Tire suas dúvidas sobre este material diretamente com o professor.</p>
        </div>
      </div>

      {session ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            rows={3}
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Digite sua dúvida ou comentário sobre este material..."
            className="w-full rounded-2xl border border-border dark:border-border bg-white dark:bg-card p-4 text-sm font-medium text-foreground dark:text-foreground focus:outline-none focus:border-primary resize-y shadow-xs"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !newComment.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-xs font-black text-white shadow-md shadow-primary/20 transition hover:bg-primary/90 disabled:opacity-60"
            >
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              Enviar Dúvida
            </button>
          </div>
        </form>
      ) : (
        <EmptyState
          icon={<MessageSquare size={24} aria-hidden="true" />}
          title="Login necessário"
          description="Faça login na plataforma para enviar dúvidas e interagir nos materiais didáticos."
          className="p-6 text-center"
        />
      )}

      {loading ? (
        <div className="flex justify-center py-8 text-primary">
          <Loader2 className="animate-spin" size={24} />
        </div>
      ) : comments.length === 0 ? (
        <EmptyState
          icon={<MessageSquare size={24} aria-hidden="true" />}
          title="Nenhuma dúvida registrada ainda."
          description="Seja o primeiro a perguntar!"
          className="p-6 text-center"
        />
      ) : (
        <div className="space-y-4">
          {comments.map((comment) => (
            <div key={comment.id} className="rounded-2xl border border-border dark:border-border bg-white dark:bg-card p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  {comment.user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- avatar do usuário com origem livre, fora da allowlist do next/image
                    <img src={comment.user.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
                      {comment.user.name ? comment.user.name.charAt(0).toUpperCase() : "U"}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-foreground dark:text-foreground">{comment.user.name || "Aluno(a)"}</span>
                      {isTeacherOrAdminRole(comment.user.role) ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/5 dark:bg-brand-950/60 px-2 py-0.5 text-[10px] font-black text-primary dark:text-brand-300">
                          <ShieldCheck size={11} /> Professor
                        </span>
                      ) : null}
                    </div>
                    <time className="text-[10px] text-muted-foreground">{new Date(comment.createdAt).toLocaleString("pt-BR")}</time>
                  </div>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-foreground dark:text-muted-foreground pl-10 whitespace-pre-wrap">{comment.content}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

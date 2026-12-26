'use client';

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, CheckCircle2, Edit3, Loader2, Search, Shield, Trash2, XCircle } from "lucide-react";
import { ListPagination, useListPagination } from "@/components/list-pagination";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useModalA11y } from "@/components/use-modal-a11y";

type ForumStatus = "pending" | "approved" | "rejected" | "resolved";

type AdminForumPost = {
  id: number;
  title: string;
  authorName: string | null;
  authorEmail: string | null;
  category: string;
  content: string;
  audioUrl: string | null;
  status: ForumStatus;
  moderationNote: string | null;
  createdAt: string;
  updatedAt: string;
  replies: number;
  reported?: boolean;
  risk?: { level: "alto" | "medio"; reasons: string[] } | null;
  replyList?: Array<{ id: number; content: string; authorName: string | null; createdAt: string; risk?: { level: string; reasons: string[] } | null }>;
};

const statusLabels: Record<ForumStatus, string> = {
  pending: "Pendente",
  approved: "Aprovado",
  rejected: "Rejeitado",
  resolved: "Resolvido",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function AdminForumModerationPage() {
  const [posts, setPosts] = useState<AdminForumPost[]>([]);
  const [summary, setSummary] = useState<Record<string, number> | null>(null);
  const [onlyRisk, setOnlyRisk] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [openRepliesId, setOpenRepliesId] = useState<number | null>(null);
  const [pendingReplyId, setPendingReplyId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | ForumStatus>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState({ title: "", content: "", category: "" });

  const loadPosts = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());
      const response = await fetch(`/api/admin/forum?${params.toString()}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Não foi possível carregar a moderação.");
      setPosts(body.posts || []); setSummary(body.summary || null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar os tópicos persistidos.");
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(loadPosts, 180);
    return () => window.clearTimeout(timer);
  }, [loadPosts]);

  const pendingCount = summary?.pending ?? posts.filter((post) => post.status === "pending").length;
  const visiblePosts = useMemo(() => onlyRisk ? posts.filter((post) => post.risk || post.reported) : posts, [posts, onlyRisk]);
  const postsPagination = useListPagination(visiblePosts, 20, [search, statusFilter, onlyRisk]);

  async function updatePost(postId: number, payload: Record<string, unknown>, successMessage: string) {
    try {
      setSavingId(postId);
      setError(null);
      const response = await fetch("/api/admin/forum", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, ...payload }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Não foi possível atualizar o tópico.");
      setNotice(successMessage);
      setEditingId(null);
      await loadPosts();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível atualizar o tópico.");
    } finally {
      setSavingId(null);
    }
  }

  const [pendingRejectId, setPendingRejectId] = useState<number | null>(null);
  const rejectRef = useModalA11y(pendingRejectId !== null, () => setPendingRejectId(null));
  async function rejectPost(postId: number) {
    try {
      setSavingId(postId);
      const response = await fetch(`/api/admin/forum?id=${postId}&reason=${encodeURIComponent(rejectReason.trim())}`, { method: "DELETE" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Não foi possível rejeitar o tópico.");
      setNotice("Tópico rejeitado e registrado na auditoria.");
      await loadPosts();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível rejeitar o tópico.");
    } finally {
      setSavingId(null);
    }
  }

  function startEdit(post: AdminForumPost) {
    setEditingId(post.id);
    setEditDraft({ title: post.title, content: post.content, category: post.category });
  }

  return (
    <div className="page-container py-8 sm:py-10 space-y-8">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Link href="/admin" className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-base font-bold text-primary hover:underline">
            <ArrowLeft size={14} /> Voltar ao Painel Administrativo
          </Link>
          <h1 className="text-3xl font-black text-foreground flex items-center gap-3"><Shield className="text-primary" size={28} /> Moderação do Fórum</h1>
          <p className="text-sm text-muted-foreground mt-2">Eu vejo aqui os tópicos e as respostas que já existem.</p>
        </div>
        <div className="surface-card px-4 py-3 text-xs font-bold text-foreground">{pendingCount} pendente(s) nesta consulta</div>
      </div>

      {notice && <div role="status" className="rounded-lg border border-success-200 bg-success-50 px-4 py-3 text-xs font-bold text-success-800 dark:border-success-900/50 dark:bg-success-950/30 dark:text-success-200">{notice}</div>}
      {error && <div role="alert" className="rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-xs font-bold text-brand-800 dark:bg-primary/15 dark:text-brand-300">{error}</div>}

      <div className="surface-card p-4 flex flex-col sm:flex-row gap-3">
        <label className="relative flex-1">
          <span className="sr-only">Pesquisar tópicos</span>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar título, conteúdo, autor ou categoria" className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2.5 text-sm text-foreground" />
        </label>
        <select aria-label="Filtrar tópicos por status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | ForumStatus)} className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground">
          <option value="all">Todos os status</option>
          {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="button" onClick={loadPosts} className="min-h-11 rounded-lg border border-border px-4 py-2.5 text-base font-bold text-foreground hover:bg-muted">Atualizar</button>
      </div>

      {summary && <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">{[["Pendentes",summary.pending],["Aprovados",summary.approved],["Rejeitados",summary.rejected],["Resolvidos",summary.resolved],["Denúncias",summary.reported],["Com risco",summary.risk]].map(([label,value]) => <div key={label} className="surface-card p-4"><p className="text-2xl font-black text-foreground">{value ?? 0}</p><p className="text-base font-bold text-muted-foreground">{label}</p></div>)}</div>}
      <label className="flex min-h-11 items-center gap-3 text-base font-bold text-foreground"><input type="checkbox" checked={onlyRisk} onChange={(e)=>setOnlyRisk(e.target.checked)} className="h-5 w-5" /> Mostrar só denúncias e itens de risco (contato, link, dado pessoal, possível menor)</label>
      {loading ? (
        <div className="surface-card p-10 flex items-center justify-center gap-3 text-sm text-muted-foreground"><Loader2 className="animate-spin" size={18} /> Carregando registros reais…</div>
      ) : visiblePosts.length === 0 ? (
        <div className="empty-state p-12 text-sm text-muted-foreground">Nenhum tópico persistido corresponde aos filtros atuais.</div>
      ) : (
        <div className="space-y-4">
          {postsPagination.pageItems.map((post) => (
            <article key={post.id} className="surface-card p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="rounded-lg bg-primary/5 px-2.5 py-1 text-[11px] font-bold text-primary">{post.category}</span>
                    <span className="rounded-lg bg-muted px-2.5 py-1 text-base font-bold text-muted-foreground">{statusLabels[post.status]}</span>{post.reported && <span className="rounded-lg bg-primary px-2.5 py-1 text-base font-bold text-white">Denunciado</span>}{post.risk && <span className="rounded-lg border border-primary/40 px-2.5 py-1 text-base font-bold text-primary">Risco {post.risk.level}: {post.risk.reasons.join(", ")}</span>}
                  </div>
                  {editingId === post.id ? (
                    <input aria-label="Título do tópico" value={editDraft.title} onChange={(event) => setEditDraft((draft) => ({ ...draft, title: event.target.value }))} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-lg font-black text-foreground" />
                  ) : <h2 className="break-words text-lg font-black text-foreground">{post.title}</h2>}
                  <p className="mt-1 break-all text-xs text-muted-foreground">{post.authorName || "Usuário sem nome"} · {post.authorEmail || "e-mail não informado"} · {formatDate(post.createdAt)}</p>
                </div>
                <span className="text-xs text-muted-foreground">{post.replies} resposta(s)</span>
              </div>

              {editingId === post.id ? (
                <div className="space-y-3">
                  <textarea aria-label="Conteúdo do tópico" value={editDraft.content} onChange={(event) => setEditDraft((draft) => ({ ...draft, content: event.target.value }))} rows={5} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" />
                  <input aria-label="Categoria do tópico" value={editDraft.category} onChange={(event) => setEditDraft((draft) => ({ ...draft, category: event.target.value }))} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" />
                </div>
              ) : <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground/80">{post.content}</p>}

              {post.audioUrl && <audio controls preload="none" src={post.audioUrl} className="w-full" aria-label={`Áudio do tópico ${post.title}`} />}
              {post.moderationNote && <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">Nota de moderação: {post.moderationNote}</p>}

              {(post.replyList?.length ?? 0) > 0 && <div><button type="button" onClick={() => setOpenRepliesId(openRepliesId === post.id ? null : post.id)} className="min-h-11 rounded-lg border border-border px-4 text-base font-bold text-foreground">{openRepliesId === post.id ? "Ocultar respostas" : `Revisar ${post.replyList!.length} resposta(s)`}</button>{openRepliesId === post.id && <ul className="mt-3 space-y-3">{post.replyList!.map((reply) => <li key={reply.id} className="rounded-lg bg-muted p-4"><p className="text-base text-foreground whitespace-pre-wrap break-words">{reply.content}</p><p className="mt-1 text-base text-muted-foreground">{reply.authorName || "Usuário"} · {formatDate(reply.createdAt)}{reply.risk ? ` · Risco: ${reply.risk.reasons.join(", ")}` : ""}</p><button type="button" onClick={() => setPendingReplyId(reply.id)} className="mt-2 min-h-11 rounded-lg border border-primary/30 px-4 text-base font-bold text-primary">Ocultar resposta</button></li>)}</ul>}</div>}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                {editingId === post.id ? (
                  <>
                    <button type="button" disabled={savingId === post.id} onClick={() => updatePost(post.id, editDraft, "Tópico editado e salvo.")} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-white disabled:opacity-60"><Check size={14} /> Salvar edição</button>
                    <button type="button" onClick={() => setEditingId(null)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-bold text-foreground"><XCircle size={14} /> Cancelar</button>
                  </>
                ) : (
                  <>
                    {post.status === "pending" && <button type="button" disabled={savingId === post.id} onClick={() => updatePost(post.id, { status: "approved" }, "Tópico aprovado e registrado.")} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-success-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-60"><CheckCircle2 size={14} /> Aprovar</button>}
                    {post.status === "approved" && <button type="button" disabled={savingId === post.id} onClick={() => updatePost(post.id, { status: "resolved" }, "Tópico marcado como resolvido.")} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-60"><CheckCircle2 size={14} /> Resolver</button>}
                    <button type="button" onClick={() => startEdit(post)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-bold text-foreground hover:bg-muted"><Edit3 size={14} /> Editar</button>
                    {post.status === "rejected" && <button type="button" disabled={savingId === post.id} onClick={() => updatePost(post.id, { status: "pending", moderationNote: "Restaurado para nova revisão." }, "Tópico restaurado para revisão.")} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-base font-bold text-foreground">Restaurar</button>}
                    {post.status !== "rejected" && <button type="button" disabled={savingId === post.id} onClick={() => setPendingRejectId(post.id)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/25 px-3 py-2 text-xs font-bold text-primary hover:bg-primary/5 disabled:opacity-60"><Trash2 size={14} /> Rejeitar</button>}
                  </>
                )}
                {savingId === post.id && <Loader2 size={16} className="animate-spin text-muted-foreground self-center" />}
              </div>
            </article>
          ))}
          <ListPagination {...postsPagination} onPageChange={postsPagination.setPage} itemLabel="tópicos" />
        </div>
      )}
      <ConfirmDialog open={pendingReplyId !== null} title="Ocultar resposta?" description="A resposta sai do fórum e a ação fica registrada na auditoria." confirmLabel="Ocultar resposta" onCancel={() => setPendingReplyId(null)} onConfirm={async () => { const replyId = pendingReplyId; setPendingReplyId(null); if (replyId === null) return; const r = await fetch(`/api/admin/forum?replyId=${replyId}`, { method: "DELETE" }); if (r.ok) { setNotice("Resposta ocultada e registrada."); await loadPosts(); } else setError("Não foi possível ocultar a resposta."); }} />
      {pendingRejectId !== null && <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingRejectId(null); }}><div ref={rejectRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="reject-title" className="modal-panel w-full max-w-md rounded-lg border border-border bg-card p-6 space-y-4 text-card-foreground shadow-2xl outline-none"><h2 id="reject-title" className="text-xl font-black text-foreground">Rejeitar tópico</h2><label className="block text-base font-bold text-foreground">Motivo obrigatório<textarea value={rejectReason} onChange={(e)=>setRejectReason(e.target.value)} rows={3} className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-base text-foreground" placeholder="Ex.: contém telefone/contato externo" /></label><div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" onClick={()=>setPendingRejectId(null)} className="min-h-11 rounded-lg border border-border px-4 text-base font-bold text-foreground">Cancelar</button><button type="button" disabled={!rejectReason.trim()} onClick={()=>{const id=pendingRejectId; setPendingRejectId(null); if(id!==null) void rejectPost(id);}} className="min-h-11 rounded-lg bg-primary px-4 text-base font-bold text-white disabled:opacity-50">Rejeitar</button></div></div></div>}
    </div>
  );
}

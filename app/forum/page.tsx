'use client';

import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, Flag, MessageSquare, PlusCircle, Search, ShieldAlert, Tag, ThumbsUp } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

type ForumPost = {
  id: number;
  title: string;
  author: string;
  category: string;
  content: string;
  audioUrl: string | null;
  likes: number;
  replies: number;
  createdAt: string;
  status: "approved" | "resolved";
};

const fallbackCategories = ["Todos", "Gramática", "Pronúncia", "Dicas", "Vocabulário"];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function ForumPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todos");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("Gramática");
  const [newContent, setNewContent] = useState("");
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [categories, setCategories] = useState(fallbackCategories);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [likingId, setLikingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [reportId, setReportId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState("Dado pessoal ou contato externo");

  const loadPosts = useCallback(async (append = false) => {
    try {
      if (append) setLoadingMore(true); else setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set("search", searchTerm.trim());
      if (selectedCategory !== "Todos") params.set("category", selectedCategory);
      params.set("limit", "12");
      params.set("offset", String(append ? posts.length : 0));
      const response = await fetch(`/api/forum?${params.toString()}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Não foi possível carregar o fórum.");
      setPosts((current) => append ? [...current, ...(body.posts || [])] : (body.posts || []));
      setHasMore(Boolean(body.pagination?.hasMore));
      if (Array.isArray(body.categories) && body.categories.length) setCategories(["Todos", ...body.categories]);
    } catch (cause) {
      setPosts([]);
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar os tópicos persistidos.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [searchTerm, selectedCategory, posts.length]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setIsModalOpen(false); setReportId(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(loadPosts, 180);
    return () => window.clearTimeout(timer);
  }, [loadPosts]);

  const visiblePosts = useMemo(() => posts, [posts]);

  async function handleLike(postId: number) {
    // Atualização otimista imediata para feedback instantâneo (Optimistic UI)
    const previousPosts = posts;
    setPosts((current) =>
      current.map((post) => (post.id === postId ? { ...post, likes: post.likes + 1 } : post))
    );
    try {
      setLikingId(postId);
      const response = await fetch(`/api/forum/${postId}/like`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Não foi possível atualizar a curtida.");
      setPosts((current) =>
        current.map((post) => (post.id === postId ? { ...post, likes: body.likes } : post))
      );
    } catch (cause) {
      // Rollback em caso de falha de rede ou validação
      setPosts(previousPosts);
      setError(cause instanceof Error ? cause.message : "Não foi possível atualizar a curtida.");
    } finally {
      setLikingId(null);
    }
  }

  async function handleCreatePost(event: React.FormEvent) {
    event.preventDefault();
    try {
      setSubmitting(true);
      setError(null);
      const response = await fetch("/api/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle, category: newCategory, content: newContent }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Não foi possível publicar o tópico.");
      setNewTitle("");
      setNewContent("");
      setIsModalOpen(false);
      setNotice("Tópico enviado para moderação. Ele aparecerá publicamente após aprovação.");
      await loadPosts(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível publicar o tópico.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-container py-8 sm:py-10 space-y-8">
      <div className="rounded-lg bg-primary p-8 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 border border-white/20 bg-white/10 px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider"><MessageSquare size={15} /> Pergunte aqui</div>
          <h1 className="text-3xl font-black tracking-tight">Fórum: dúvidas e prática de inglês</h1>
          <p className="text-white/90 text-sm max-w-xl leading-relaxed">Tem uma dúvida de inglês? Pergunta aqui — eu respondo, e outros alunos também podem ajudar. Todo tópico passa por moderação antes de aparecer.</p>
        </div>
        <button type="button" onClick={() => setIsModalOpen(true)} className="bg-white text-primary hover:bg-muted font-black text-xs px-6 py-3.5 rounded-full shadow-lg transition flex items-center gap-2 shrink-0"><PlusCircle size={17} /> Nova Discussão</button>
      </div>

      <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 flex gap-3"><ShieldAlert className="text-primary shrink-0" size={24} /><p className="text-base text-foreground"><strong>Segurança:</strong> não compartilhe telefone, endereço, escola, foto, localização nem contato fora do site. Se algo te deixar desconfortável, use <strong>Denunciar</strong> — o tópico sai do ar até eu revisar.</p></div>
      {notice && <div role="status" className="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-xs font-bold text-success-800">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-xs font-bold text-primary">{error}</div>}

      <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <label htmlFor="forum-search" className="relative w-full md:w-96">
          <span className="sr-only">Buscar tópicos</span>
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
          <input id="forum-search" type="search" placeholder="Buscar dúvidas, termos ou dicas..." value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} className="w-full bg-background border border-border rounded-2xl pl-10 pr-4 py-3 text-sm font-bold text-foreground focus:outline-primary" />
        </label>
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto min-w-0 pb-2 md:pb-0">
          {categories.map((category) => <button key={category} type="button" onClick={() => setSelectedCategory(category)} className={`px-4 py-2 rounded-full text-xs font-bold transition whitespace-nowrap ${selectedCategory === category ? "bg-primary text-white" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}>{category}</button>)}
        </div>
      </div>

      {loading ? (
        <div className="surface-card p-12 text-center text-sm text-muted-foreground">Carregando tópicos persistidos…</div>
      ) : visiblePosts.length === 0 ? (
        <EmptyState
          icon={<MessageSquare size={24} aria-hidden="true" />}
          title="Nenhum tópico publicado ainda."
          description="Tem uma dúvida? Publica aqui — eu reviso antes de aparecer."
          action={
            <button type="button" onClick={() => setIsModalOpen(true)} className="btn-primary inline-flex min-h-12 items-center justify-center gap-2">
              <PlusCircle size={17} aria-hidden="true" /> Criar a primeira discussão
            </button>
          }
          className="p-12 text-center"
        />
      ) : (
        <div className="grid gap-4">
          {visiblePosts.map((post) => (
            <article key={post.id} className="surface-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div><p className="text-xs font-bold text-foreground">{post.author}</p><p className="text-[10px] text-muted-foreground">{formatDate(post.createdAt)}</p></div>
                <div className="flex items-center gap-2"><span className="rounded-full bg-warn-50 text-warn-700 border border-warn-200 px-2.5 py-1 text-[10px] font-bold flex items-center gap-1"><Clock size={11} /> {post.status === "resolved" ? "Resolvido" : "Publicado"}</span><span className="rounded-full bg-primary/5 text-primary border border-primary/25 px-3 py-1 text-[10px] font-bold flex items-center gap-1.5"><Tag size={12} /> {post.category}</span></div>
              </div>
              <h2 className="text-base font-black text-foreground">{post.title}</h2>
              <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">{post.content}</p>
              {post.audioUrl && <audio controls preload="none" src={post.audioUrl} className="w-full" aria-label={`Áudio do tópico ${post.title}`} />}
              <div className="flex items-center gap-6 pt-2 border-t border-border text-xs font-bold text-muted-foreground"><button type="button" disabled={likingId === post.id} onClick={() => handleLike(post.id)} className="flex items-center gap-1.5 hover:text-primary disabled:opacity-60"><ThumbsUp size={15} /> {post.likes} Curtidas</button><span className="flex items-center gap-1.5"><MessageSquare size={15} /> {post.replies} Respostas</span><button type="button" onClick={() => setReportId(post.id)} className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/30 px-4 text-base font-bold text-primary"><Flag size={16} /> Denunciar</button></div>
            </article>
          ))}
        </div>
      )}

      {hasMore && !loading && <div className="flex justify-center"><button type="button" disabled={loadingMore} onClick={() => void loadPosts(true)} className="btn-secondary inline-flex min-h-12 items-center justify-center px-6 disabled:opacity-50">{loadingMore ? "Carregando…" : "Carregar mais tópicos"}</button></div>}

      {reportId !== null && <div className="modal-overlay" role="presentation" onMouseDown={(e)=>{if(e.target===e.currentTarget)setReportId(null);}}><div role="dialog" aria-modal="true" aria-labelledby="report-title" className="modal-panel w-full max-w-md rounded-lg border border-border bg-background p-6 space-y-4"><h3 id="report-title" className="text-xl font-black text-foreground">Denunciar tópico</h3><p className="text-base text-muted-foreground">O tópico sai do ar até a revisão. O autor não saberá quem denunciou.</p><label className="block text-base font-bold text-foreground">Motivo<select value={reportReason} onChange={(e)=>setReportReason(e.target.value)} className="mt-2 w-full min-h-11 rounded-lg border border-border bg-background px-3 text-base text-foreground">{["Dado pessoal ou contato externo","Ofensa, assédio ou bullying","Conteúdo impróprio para menores","Spam ou propaganda","Outro motivo"].map((r)=><option key={r} value={r}>{r}</option>)}</select></label><div className="flex justify-end gap-3"><button type="button" onClick={()=>setReportId(null)} className="min-h-11 rounded-lg border border-border px-4 text-base font-bold text-foreground">Cancelar</button><button type="button" onClick={async()=>{const r=await fetch(`/api/forum/${reportId}/report`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason:reportReason})}); const b=await r.json().catch(()=>({})); setReportId(null); if(r.ok){setNotice(b.message||"Denúncia registrada."); await loadPosts(false);} else setError(b.error||"Não foi possível denunciar.");}} className="min-h-11 rounded-lg bg-primary px-4 text-base font-bold text-white">Enviar denúncia</button></div></div></div>}
      {isModalOpen && <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsModalOpen(false); }}><div role="dialog" aria-modal="true" aria-labelledby="forum-dialog-title" className="modal-panel w-full max-w-lg rounded-lg border border-border bg-background p-6 shadow-2xl space-y-6"><div className="flex items-center justify-between border-b border-border pb-4"><h3 id="forum-dialog-title" className="text-lg font-black text-foreground">Nova Discussão ou Dúvida</h3><button type="button" onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground">Fechar</button></div><form onSubmit={handleCreatePost} className="space-y-4"><label htmlFor="forum-title" className="sr-only">Título da discussão</label><input id="forum-title" type="text" required minLength={3} maxLength={200} placeholder="Título da dúvida ou dica" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} className="w-full bg-muted border border-border rounded-xl px-4 py-3 text-sm font-bold text-foreground" /><label htmlFor="forum-category" className="sr-only">Categoria da discussão</label><select id="forum-category" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} className="w-full bg-muted border border-border rounded-xl px-4 py-3 text-sm font-bold text-foreground">{categories.filter((category) => category !== "Todos").map((category) => <option key={category} value={category}>{category}</option>)}</select><label htmlFor="forum-content" className="sr-only">Conteúdo da discussão</label><textarea id="forum-content" rows={5} required minLength={3} maxLength={10000} placeholder="Escreva sua dúvida ou compartilhe sua dica..." value={newContent} onChange={(event) => setNewContent(event.target.value)} className="w-full bg-muted border border-border rounded-xl px-4 py-3 text-sm font-bold text-foreground resize-none" /><p className="text-xs text-muted-foreground">O envio exige uma sessão autenticada e será encaminhado para moderação.</p><div className="flex justify-end gap-3 pt-3 border-t border-border"><button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-full text-xs font-bold text-muted-foreground hover:bg-muted">Cancelar</button><button type="submit" disabled={submitting} className="bg-primary disabled:opacity-60 text-white px-6 py-2 rounded-lg text-xs font-bold">{submitting ? "Enviando…" : "Enviar para moderação"}</button></div></form></div></div>}
    </div>
  );
}

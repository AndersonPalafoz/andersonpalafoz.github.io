"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Trash2, Edit2, Plus, ArrowLeft, Loader2, FileText, Clock, Tag, Search, Bold, Italic, Heading2, Link2, ImagePlus, List, Quote, Code2, Eye, CalendarClock, Copy, Globe2, FilePenLine } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import BlogMarkdownPreview from "@/components/blog-markdown-preview";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { ListPagination, useListPagination } from "@/components/list-pagination";
import { BLOG_SLUG_PATTERN, blogExcerpt, blogWordCount, firstMarkdownImage, slugifyBlogTitle, suggestedReadingTime } from "@/lib/blog-admin-editor";

interface BlogPost {
  id: number;
  title: string;
  slug: string;
  category: string | null;
  published: string | null;
  readingTime: number | null;
  content?: string | null;
  createdAt: string;
  source?: "database" | "static";
  status?: "published" | "draft" | "scheduled";
  isStaticSlug?: boolean;
}

export default function BlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [importingStaticSlug, setImportingStaticSlug] = useState<string | null>(null);
  const [importingPublished, setImportingPublished] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    content: "",
    category: "Linguística & Ensino",
    readingTime: 5,
  });
  const [saving, setSaving] = useState(false);
  const [postToDelete, setPostToDelete] = useState<BlogPost | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("todas");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [publicationMode, setPublicationMode] = useState<"draft" | "published" | "scheduled">("published");
  const [scheduledAt, setScheduledAt] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [imageCredit, setImageCredit] = useState("");
  const [autoReadingTime, setAutoReadingTime] = useState(true);
  const [recoveredDraft, setRecoveredDraft] = useState(false);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const initialFormRef = useRef("");

  const categories = Array.from(
    new Set(posts.map((post) => post.category).filter((category): category is string => Boolean(category))),
  );
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase("pt-BR");
  const filteredPosts = posts.filter((post) => {
    const status = post.status || "published";
    const haystack = `${post.title} ${post.slug} ${post.category || ""} ${post.content || ""}`.toLocaleLowerCase("pt-BR");
    return (categoryFilter === "todas" || post.category === categoryFilter) &&
      (statusFilter === "todos" || status === statusFilter) &&
      (!normalizedSearch || haystack.includes(normalizedSearch));
  });
  const postsPagination = useListPagination(filteredPosts, 20, [searchQuery, categoryFilter, statusFilter]);
  const stats = useMemo(() => ({
    published: posts.filter((post) => (post.status || "published") === "published").length,
    draft: posts.filter((post) => post.status === "draft").length,
    scheduled: posts.filter((post) => post.status === "scheduled").length,
    categories: categories.length,
  }), [posts, categories.length]);
  const words = blogWordCount(formData.content);
  const seoDescription = blogExcerpt(formData.content, 160);
  const coverImage = firstMarkdownImage(formData.content);
  const duplicateSlug = posts.some((post) => post.slug === formData.slug && post.id !== editingId && post.slug !== importingStaticSlug);
  const slugValid = BLOG_SLUG_PATTERN.test(formData.slug);

  const openNewPostForm = () => {
    setShowForm(true); setEditingId(null); setImportingStaticSlug(null); setImportingPublished(null);
    setPublicationMode("published"); setScheduledAt(""); setAutoReadingTime(true);
    try {
      const saved = window.localStorage.getItem("admin-blog-autosave-new");
      if (saved) { const draft = JSON.parse(saved); setFormData(draft); initialFormRef.current = JSON.stringify(draft); setRecoveredDraft(true); return; }
    } catch { /* autosave é só conveniência local */ }
    const empty = { title: "", slug: "", content: "", category: "Linguística & Ensino", readingTime: 5 };
    setFormData(empty); initialFormRef.current = JSON.stringify(empty); setRecoveredDraft(false);
  };
  const closeForm = () => {
    if (JSON.stringify(formData) !== initialFormRef.current && !window.confirm("Fechar o editor? O rascunho local continua salvo neste navegador.")) return;
    setShowForm(false);
  };

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/blog");

      if (!response.ok) {
        throw new Error("Falha ao carregar postagens");
      }

      const data = await response.json();
      setPosts(data.posts || data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { queueMicrotask(() => void fetchPosts()); }, []);
  useEffect(() => {
    if (!showForm || importingStaticSlug) return;
    const key = editingId ? `admin-blog-autosave-${editingId}` : "admin-blog-autosave-new";
    const timer = window.setTimeout(() => { try { window.localStorage.setItem(key, JSON.stringify(formData)); } catch {} }, 500);
    return () => window.clearTimeout(timer);
  }, [formData, showForm, editingId, importingStaticSlug]);

  const handleTitleChange = (val: string) => {
    setFormData((prev) => ({ ...prev, title: val, slug: editingId || importingStaticSlug ? prev.slug : slugifyBlogTitle(val) }));
  };
  const insertMarkdown = (before: string, after = "", placeholder = "texto") => {
    const el = contentRef.current; const start = el?.selectionStart ?? formData.content.length;
    const end = el?.selectionEnd ?? start; const selected = formData.content.slice(start, end) || placeholder;
    const next = `${formData.content.slice(0, start)}${before}${selected}${after}${formData.content.slice(end)}`;
    setFormData((prev) => ({ ...prev, content: next, readingTime: autoReadingTime ? suggestedReadingTime(next) : prev.readingTime }));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + before.length, start + before.length + selected.length); });
  };
  const insertImage = () => {
    if (!imageUrl.trim() || !imageAlt.trim()) { toast.error("Informe URL e texto alternativo da imagem."); return; }
    const credit = imageCredit.trim() ? `\n\n*Crédito: ${imageCredit.trim()}*` : "";
    insertMarkdown(`\n\n![${imageAlt.trim()}](${imageUrl.trim()})${credit}\n\n`, "", "");
    setImageUrl(""); setImageAlt(""); setImageCredit("");
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim() || !formData.content.trim()) { toast.error("Preencha título e conteúdo do artigo."); return; }
    if (!slugValid) { toast.error("Slug inválido: use letras minúsculas, números e hífens."); return; }
    if (duplicateSlug) { toast.error("Já existe um artigo com este slug."); return; }
    if (publicationMode === "scheduled" && (!scheduledAt || new Date(scheduledAt) <= new Date())) {
      toast.error("Escolha uma data futura para agendar."); return;
    }
    const published = publicationMode === "draft" ? null : publicationMode === "scheduled" ? new Date(scheduledAt).toISOString() : importingStaticSlug ? importingPublished : new Date().toISOString();

    try {
      setSaving(true);
      const method = editingId ? "PUT" : "POST";
      const payload = importingStaticSlug
        ? { ...formData, importStaticSlug: importingStaticSlug, published }
        : editingId ? { id: editingId, ...formData, published } : { ...formData, published };
      const url = editingId
        ? `/api/admin/blog/${editingId}`
        : "/api/admin/blog";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Falha ao salvar postagem");
      }

      const data = await response.json();
      const savedPost = data.post || data;

      if (editingId) {
        setPosts(posts.map((p) => (p.id === editingId ? savedPost : p)));
      } else if (importingStaticSlug) {
        setPosts(posts.map((p) => (p.slug === importingStaticSlug ? savedPost : p)));
      } else {
        setPosts([savedPost, ...posts]);
      }

      try { window.localStorage.removeItem(editingId ? `admin-blog-autosave-${editingId}` : "admin-blog-autosave-new"); } catch {}
      setFormData({ title: "", slug: "", content: "", category: "Linguística & Ensino", readingTime: 5 });
      setEditingId(null);
      setImportingStaticSlug(null);
      setImportingPublished(null);
      setShowForm(false);
      toast.success(data.message || "Artigo salvo com sucesso.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar postagem.");
    } finally {
      setSaving(false);
    }
  };

  const handleEditPost = (post: BlogPost) => {
    setFormData({
      title: post.title,
      slug: post.slug,
      content: post.content || "",
      category: post.category || "Linguística & Ensino",
      readingTime: post.readingTime || 5,
    });
    setEditingId(post.source === "static" ? null : post.id);
    setImportingStaticSlug(post.source === "static" ? post.slug : null);
    setImportingPublished(post.source === "static" ? post.published : null);
    setPublicationMode(post.status || "published");
    setScheduledAt(post.status === "scheduled" && post.published ? new Date(post.published).toISOString().slice(0, 16) : "");
    setAutoReadingTime(false); setRecoveredDraft(false);
    initialFormRef.current = JSON.stringify({ title: post.title, slug: post.slug, content: post.content || "", category: post.category || "Linguística & Ensino", readingTime: post.readingTime || 5 });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const duplicatePost = (post: BlogPost) => {
    const copy = { title: `${post.title} (cópia)`, slug: slugifyBlogTitle(`${post.slug}-copia`), content: post.content || "", category: post.category || "Linguística & Ensino", readingTime: post.readingTime || suggestedReadingTime(post.content || "") };
    setFormData(copy); initialFormRef.current = JSON.stringify(copy); setEditingId(null); setImportingStaticSlug(null); setImportingPublished(null);
    setPublicationMode("draft"); setShowForm(true); window.scrollTo({ top: 0, behavior: "smooth" });
    toast.success("Cópia aberta como rascunho. Revise o slug antes de publicar.");
  };
  const quickPublication = async (post: BlogPost) => {
    const published = post.status === "published" ? null : new Date().toISOString();
    try {
      const response = await fetch(`/api/admin/blog/${post.id}`, { method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: post.title, slug: post.slug, content: post.content || "", category: post.category || "", readingTime: post.readingTime || 5, published }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Falha ao alterar publicação.");
      setPosts((current) => current.map((item) => item.id === post.id ? data.post : item));
      toast.success(published ? "Artigo publicado." : "Artigo movido para rascunho.");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Falha ao alterar publicação."); }
  };
  const handleDeletePost = (post: BlogPost) => {
    setPostToDelete(post);
  };

  const confirmDeletePost = async () => {
    if (!postToDelete) return;

    try {
      setDeleting(true);
      const response = await fetch(`/api/admin/blog/${postToDelete.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Falha ao deletar postagem");
      }

      setPosts(posts.filter((p) => p.id !== postToDelete.id));
      toast.success("Postagem deletada com sucesso.");
      setPostToDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao deletar postagem.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background py-12 px-4 md:px-8 lg:px-12">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card text-card-foreground p-5 sm:p-8 rounded-lg shadow-sm border border-border">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Link href="/admin" className="inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary hover:underline">
                <ArrowLeft size={16} /> Voltar ao Painel Admin
              </Link>
            </div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <FileText className="text-primary" size={32} />
              Blog
            </h1>
            <p className="text-muted-foreground mt-1">
              Eu publico aqui meus artigos, ensaios sobre linguística e dicas de inglês, formatados em Markdown.
            </p>
          </div>
          <button
onClick={() => showForm ? closeForm() : openNewPostForm()}
            className="flex min-h-11 shrink-0 items-center justify-center gap-2 bg-[#B5121B] hover:bg-[#8F0E15] text-white px-6 py-3 rounded-lg font-bold transition-all shadow-md shadow-primary/20"
          >
            <Plus size={20} />
            {showForm ? "Fechar Formulário" : "Novo Artigo Completo"}
          </button>
        </div>

        <section aria-label="Resumo do blog" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Publicados", value: stats.published, icon: Globe2 },
            { label: "Rascunhos", value: stats.draft, icon: FilePenLine },
            { label: "Agendados", value: stats.scheduled, icon: CalendarClock },
            { label: "Categorias", value: stats.categories, icon: Tag },
          ].map(({ label, value, icon: Icon }) => (
            <button key={label} type="button" onClick={() => setStatusFilter(label === "Publicados" ? "published" : label === "Rascunhos" ? "draft" : label === "Agendados" ? "scheduled" : "todos")}
              className="min-h-24 rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <Icon className="text-primary" aria-hidden="true" /><span className="mt-2 block text-3xl font-black">{value}</span>
              <span className="font-bold text-muted-foreground">{label}</span>
            </button>
          ))}
        </section>

        {/* Formulário Completo de Blog */}
        {showForm && (
          <div className="bg-card text-card-foreground rounded-lg border border-border shadow-lg p-5 sm:p-8 transition-all animate-fadeIn">
            <h2 className="text-xl font-bold text-foreground mb-6 flex items-center gap-2">
              <FileText size={20} className="text-primary" />
              {importingStaticSlug ? "Importar e editar artigo publicado no código" : editingId ? "Editar Artigo" : "Criar Novo Artigo"}
            </h2>

            {recoveredDraft && <p className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 font-semibold" role="status">Rascunho local recuperado deste navegador. Confira antes de publicar.</p>}
            {importingStaticSlug && (
              <p className="mb-6 rounded-xl border border-primary/30 bg-primary/5 p-4 text-base text-foreground">
                Este artigo já está visível no blog, publicado junto ao código pela rotina semanal. Ao salvar, ele é importado para o banco e passa a ser editável aqui, sem duplicar no blog.
              </p>
            )}
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(22rem,0.9fr)]">
            <form onSubmit={handleSavePost} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="blog-titulo" className="block text-base font-semibold text-foreground mb-2">Título do Artigo *</label>
                  <input
                    id="blog-titulo"
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Ex: Morfologia e Aquisição do Inglês para Brasileiros"
                    className="w-full px-4 py-3 rounded-xl border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition"
                  />
                </div>

                <div>
                  <label htmlFor="blog-slug" className="block text-base font-semibold text-foreground mb-2">Slug (URL amigável) *</label>
                  <input
                    id="blog-slug"
                    type="text"
                    required
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    placeholder="morfologia-e-aquisicao-ingles"
                    aria-invalid={!slugValid || duplicateSlug}
                    className="w-full px-4 py-3 rounded-xl border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition font-mono text-base bg-background"
                  />
                  <p className={`mt-2 font-semibold ${!slugValid || duplicateSlug ? "text-primary" : "text-muted-foreground"}`}>
                    {duplicateSlug ? "Este slug já está em uso." : slugValid ? `/blog/${formData.slug}` : "Use letras minúsculas, números e hífens."}
                  </p>
                </div>

                <div>
                  <label htmlFor="blog-categoria" className="block text-base font-semibold text-foreground mb-2">Categoria</label>
                  <div className="relative">
                    <Tag className="absolute left-3 top-3.5 text-muted-foreground" size={18} />
                    <input
                      id="blog-categoria"
                      type="text"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      placeholder="Ex: Linguística Aplicada"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="blog-tempo-leitura" className="block text-base font-semibold text-foreground mb-2">Tempo de Leitura (minutos)</label>
                  <div className="relative">
                    <Clock className="absolute left-3 top-3.5 text-muted-foreground" size={18} />
                    <input
                      id="blog-tempo-leitura"
                      type="number"
                      min={1}
                      max={60}
                      value={formData.readingTime}
                      onChange={(e) => { setAutoReadingTime(false); setFormData({ ...formData, readingTime: parseInt(e.target.value) || 5 }); }}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition"
                    />
                  </div>
                </div>
              </div>
              <label className="flex min-h-11 items-center gap-3 font-semibold">
                <input type="checkbox" checked={autoReadingTime} onChange={(e) => { setAutoReadingTime(e.target.checked); if (e.target.checked) setFormData((prev) => ({ ...prev, readingTime: suggestedReadingTime(prev.content) })); }} className="h-5 w-5 accent-[#B5121B]" />
                Calcular tempo de leitura automaticamente ({words} palavras)
              </label>

              <div>
                <label htmlFor="blog-conteudo" className="block text-base font-semibold text-foreground mb-2">Conteúdo do Artigo (Markdown) *</label>
                <div className="mb-2 flex flex-wrap gap-2" role="toolbar" aria-label="Formatação Markdown">
                  {[
                    { label: "Título", icon: Heading2, before: "\n## ", after: "\n", placeholder: "Subtítulo" },
                    { label: "Negrito", icon: Bold, before: "**", after: "**", placeholder: "texto" },
                    { label: "Itálico", icon: Italic, before: "*", after: "*", placeholder: "texto" },
                    { label: "Link", icon: Link2, before: "[", after: "](https://)", placeholder: "texto do link" },
                    { label: "Lista", icon: List, before: "\n- ", after: "", placeholder: "item" },
                    { label: "Citação", icon: Quote, before: "\n> ", after: "", placeholder: "citação" },
                    { label: "Código", icon: Code2, before: "`", after: "`", placeholder: "código" },
                  ].map(({ label, icon: Icon, before, after, placeholder }) => (
                    <button key={label} type="button" onClick={() => insertMarkdown(before, after, placeholder)} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 font-bold hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                      <Icon size={17} aria-hidden="true" />{label}
                    </button>
                  ))}
                </div>
                <textarea
                  ref={contentRef}
                  id="blog-conteudo"
                  rows={16}
                  required
                  value={formData.content}
                  onChange={(e) => { const content = e.target.value; setFormData((prev) => ({ ...prev, content, readingTime: autoReadingTime ? suggestedReadingTime(content) : prev.readingTime })); }}
                  placeholder="Escreva seu artigo utilizando formatação Markdown (títulos ##, listas, negrito, etc.)..."
                  className="w-full px-4 py-3 rounded-xl border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition font-mono text-base"
                />
              </div>

              <fieldset className="rounded-2xl border border-border bg-background p-4">
                <legend className="px-2 font-black">Imagem no artigo</legend>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="font-semibold">URL da imagem<input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://… ou /imagem.jpg" className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-3" /></label>
                  <label className="font-semibold">Texto alternativo *<input value={imageAlt} onChange={(e) => setImageAlt(e.target.value)} placeholder="Descreva a imagem para quem não a vê" className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-3" /></label>
                  <label className="font-semibold md:col-span-2">Crédito / licença<input value={imageCredit} onChange={(e) => setImageCredit(e.target.value)} placeholder="Autor, fonte e licença — confira os direitos antes de publicar" className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-3" /></label>
                </div>
                <button type="button" onClick={insertImage} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary/40 px-4 font-bold text-primary hover:bg-primary/5"><ImagePlus size={18} /> Inserir imagem</button>
                {coverImage && <p className="mt-3 font-semibold text-muted-foreground">Primeira imagem detectada: {coverImage.alt || "sem texto alternativo"}</p>}
              </fieldset>

              <fieldset className="rounded-2xl border border-border bg-background p-4">
                <legend className="px-2 font-black">Publicação</legend>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Estado de publicação">
                  {([["draft", "Rascunho"], ["published", "Publicar agora"], ["scheduled", "Agendar"]] as const).map(([value, label]) => (
                    <button key={value} type="button" role="radio" aria-checked={publicationMode === value} onClick={() => setPublicationMode(value)}
                      className={`min-h-11 rounded-full border px-4 font-black ${publicationMode === value ? "border-[#B5121B] bg-[#B5121B] text-white" : "border-border bg-card"}`}>{label}</button>
                  ))}
                </div>
                {publicationMode === "scheduled" && (
                  <label className="mt-4 block font-semibold">Data e hora (seu fuso)
                    <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className="mt-1 block min-h-11 rounded-xl border border-border bg-card px-3 py-2" />
                  </label>
                )}
                <p className="mt-3 text-muted-foreground">Rascunho e agendado não aparecem no blog público antes da hora.</p>
              </fieldset>

              <div className="flex flex-wrap items-center justify-end gap-4 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={closeForm}
                  className="min-h-11 px-6 py-3 rounded-lg border border-border text-foreground font-semibold hover:bg-muted transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-11 px-6 py-3 rounded-lg bg-[#B5121B] hover:bg-[#8F0E15] text-white font-bold transition flex items-center gap-2 shadow-md shadow-primary/20 disabled:opacity-50"
                >
                  {saving && <Loader2 className="animate-spin" size={18} />}
                  {publicationMode === "draft" ? "Salvar rascunho" : publicationMode === "scheduled" ? "Agendar artigo" : importingStaticSlug ? "Salvar no admin" : editingId ? "Salvar e publicar" : "Publicar Artigo"}
                </button>
              </div>
            </form>
            <div className="space-y-4">
              <BlogMarkdownPreview markdown={formData.content} title={formData.title} category={formData.category} readingTime={formData.readingTime} />
              <section aria-label="Pré-visualização de busca e SEO" className="rounded-2xl border border-border bg-background p-5">
                <h3 className="flex items-center gap-2 text-xl font-black"><Eye className="text-primary" /> Busca e compartilhamento</h3>
                <div className="mt-4 rounded-xl border border-border bg-card p-4">
                  <p className="break-all font-semibold text-muted-foreground">andersonpalafoz.vercel.app/blog/{formData.slug || "slug-do-artigo"}</p>
                  <p className="mt-1 text-xl font-bold text-[#12325E] dark:text-brand-300">{formData.title || "Título do artigo"} | Anderson Palafoz</p>
                  <p className="mt-1 leading-7 text-muted-foreground">{seoDescription || "O resumo automático aparecerá aqui a partir do conteúdo."}</p>
                </div>
                <ul className="mt-4 space-y-2 font-semibold">
                  <li>Título: {formData.title.length}/60 caracteres {formData.title.length > 60 ? "— pode cortar na busca" : "— bom tamanho"}</li>
                  <li>Resumo: {seoDescription.length}/160 caracteres</li>
                  <li>Conteúdo: {words} palavras · {formData.readingTime} min de leitura</li>
                  <li>Imagem: {coverImage ? (coverImage.alt ? "com texto alternativo" : "sem texto alternativo") : "nenhuma imagem no texto"}</li>
                </ul>
              </section>
            </div>
            </div>
          </div>
        )}

        {/* Busca e filtro */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar título, slug, categoria ou conteúdo..."
              aria-label="Buscar artigo por título, slug, categoria ou conteúdo"
              className="w-full rounded-xl border border-border bg-card py-3 pl-10 pr-4 text-base text-foreground outline-none transition focus:ring-2 focus:ring-primary"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrar por categoria"
            className="h-12 max-w-full rounded-xl border border-border bg-card px-3 text-base font-bold text-foreground"
          >
            <option value="todas">Todas as categorias</option>
            {categories.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrar por estado"
            className="h-12 max-w-full rounded-xl border border-border bg-card px-3 text-base font-bold text-foreground">
            <option value="todos">Todos os estados</option><option value="published">Publicados</option>
            <option value="draft">Rascunhos</option><option value="scheduled">Agendados</option>
          </select>
        </div>

        {/* Listagem de Artigos */}
        <div className="bg-card text-card-foreground rounded-lg border border-border shadow-sm overflow-hidden">
          <div className="p-6 border-b border-border flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-foreground">Artigos do blog</h2>
            <span className="text-base text-muted-foreground dark:text-muted-foreground font-medium">{filteredPosts.length === posts.length ? `${posts.length} artigos no blog` : `${filteredPosts.length} de ${posts.length} artigos`}</span>
          </div>

          {loading ? (
            <div className="p-12 text-center flex flex-col items-center justify-center gap-3">
              <Loader2 className="animate-spin text-primary" size={32} />
              <p className="text-muted-foreground font-medium">Carregando artigos...</p>
            </div>
          ) : error ? (
            <div className="p-12 text-center text-primary font-medium" role="alert"><p>{error}</p><button type="button" onClick={() => void fetchPosts()} className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-primary/40 px-4 py-2 font-bold text-primary hover:bg-primary/5">Tentar novamente</button></div>
          ) : posts.length === 0 ? (
            <div className="empty-state p-12 space-y-3">
              <FileText size={48} className="mx-auto text-muted-foreground dark:text-muted-foreground" />
              <p className="text-muted-foreground font-medium">Nenhum artigo publicado ainda.</p>
              <button
                type="button"
                onClick={openNewPostForm}
                className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#B5121B] hover:bg-[#8F0E15] text-white px-6 py-3 rounded-lg font-bold transition shadow-md shadow-primary/20"
              >
                <Plus size={18} /> Criar o primeiro artigo
              </button>
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="empty-state p-12 space-y-3">
              <Search size={48} className="mx-auto text-muted-foreground dark:text-muted-foreground" />
              <p className="text-muted-foreground font-medium">Nenhum artigo corresponde aos filtros.</p>
              <button
                type="button"
                onClick={() => { setSearchQuery(""); setCategoryFilter("todas"); setStatusFilter("todos"); }}
                className="min-h-11 px-6 py-3 rounded-lg border border-border text-foreground font-semibold hover:bg-muted transition"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {postsPagination.pageItems.map((post) => (
                <div key={post.id} className="p-6 hover:bg-background transition flex flex-col md:flex-row md:items-center justify-between gap-4">
                  {firstMarkdownImage(post.content) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={firstMarkdownImage(post.content)!.src} alt="" className="h-24 w-full shrink-0 rounded-xl object-cover md:w-36" loading="lazy" />
                  )}
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="px-3 py-1 rounded-full text-base font-bold uppercase bg-primary/10 text-primary">
                        {post.category || "Geral"}
                      </span>
                      <span className="px-3 py-1 rounded-full text-base font-bold bg-muted text-foreground">
                        {post.status === "draft" ? "Rascunho" : post.status === "scheduled" ? "Agendado" : "Publicado"}
                      </span>
                      {post.source === "static" && (
                        <span className="px-3 py-1 rounded-full text-base font-bold bg-primary/10 text-primary">
                          Publicado no código
                        </span>
                      )}
                      <span className="text-base text-muted-foreground dark:text-muted-foreground font-semibold flex items-center gap-1">
                        <Clock size={14} /> {post.readingTime || 5} min de leitura
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-foreground break-words">{post.title}</h3>
                    <p className="text-base text-muted-foreground dark:text-muted-foreground font-mono break-all">/blog/{post.slug}</p>
                    <p className="line-clamp-2 leading-7 text-muted-foreground">{blogExcerpt(post.content)}</p>
                    <p className="font-semibold text-muted-foreground">{post.published ? new Date(post.published).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" }) : "Sem data de publicação"}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {(post.status || "published") === "published" && <Link
                      href={`/blog/${post.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-11 px-4 py-2 rounded-lg bg-muted dark:bg-muted hover:bg-border/60 text-foreground font-semibold text-base transition flex items-center gap-1.5"
                    >
                      Ver Artigo
                    </Link>}
                    <button
                      onClick={() => handleEditPost(post)}
                      className="min-h-11 px-4 py-2 rounded-lg bg-primary/5 hover:bg-primary/10 text-primary font-semibold text-base transition flex items-center gap-1.5"
                    >
                      <Edit2 size={14} /> {post.source === "static" ? "Importar e editar" : "Editar"}
                    </button>
                    <button type="button" onClick={() => duplicatePost(post)} className="min-h-11 px-4 py-2 rounded-lg bg-muted font-semibold flex items-center gap-1.5"><Copy size={15} /> Duplicar</button>
                    {post.source !== "static" && (
                      <button type="button" onClick={() => void quickPublication(post)} className="min-h-11 px-4 py-2 rounded-lg border border-primary/40 font-semibold text-primary flex items-center gap-1.5">
                        {post.status === "published" ? <FilePenLine size={15} /> : <Globe2 size={15} />}
                        {post.status === "published" ? "Virar rascunho" : "Publicar"}
                      </button>
                    )}
                    {post.source !== "static" && !post.isStaticSlug && (
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => handleDeletePost(post)}
                      aria-label={`Excluir artigo ${post.title}`}
                    >
                      <Trash2 size={16} aria-hidden="true" /> Excluir
                    </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <ListPagination {...postsPagination} onPageChange={postsPagination.setPage} itemLabel="artigos" />
        </div>
      </div>

      <ConfirmDialog
        open={postToDelete !== null}
        title="Excluir artigo?"
        description={postToDelete ? `Esta ação remove o artigo “${postToDelete.title}” do blog.` : "Esta ação remove o artigo do blog."}
        confirmLabel="Excluir"
        busy={deleting}
        onConfirm={() => void confirmDeletePost()}
        onCancel={() => setPostToDelete(null)}
      />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Trash2, Edit2, Plus, ArrowLeft, Loader2, FileText, Clock, Tag, Search } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import BlogMarkdownPreview from "@/components/blog-markdown-preview";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { ListPagination, useListPagination } from "@/components/list-pagination";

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

  const categories = Array.from(
    new Set(posts.map((post) => post.category).filter((category): category is string => Boolean(category))),
  );
  const filteredPosts = posts.filter(
    (post) =>
      (categoryFilter === "todas" || post.category === categoryFilter) &&
      post.title.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );
  const postsPagination = useListPagination(filteredPosts, 20, [searchQuery, categoryFilter]);

  const openNewPostForm = () => {
    setShowForm(true);
    setEditingId(null);
    setImportingStaticSlug(null);
    setImportingPublished(null);
    setFormData({ title: "", slug: "", content: "", category: "Linguística & Ensino", readingTime: 5 });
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

  useEffect(() => {
    queueMicrotask(() => void fetchPosts());
  }, []);

  const handleTitleChange = (val: string) => {
    const slug = val
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setFormData((prev) => ({ ...prev, title: val, slug: editingId ? prev.slug : slug }));
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title || !formData.slug || !formData.content) {
      toast.error("Preencha título, slug e conteúdo do artigo.");
      return;
    }

    try {
      setSaving(true);
      const method = editingId ? "PUT" : "POST";
      const payload = importingStaticSlug
        ? { ...formData, importStaticSlug: importingStaticSlug, published: importingPublished }
        : editingId
          ? { id: editingId, ...formData }
          : formData;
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

      setFormData({ title: "", slug: "", content: "", category: "Linguística & Ensino", readingTime: 5 });
      setEditingId(null);
      setImportingStaticSlug(null);
      setImportingPublished(null);
      setShowForm(false);
      toast.success(importingStaticSlug ? "Artigo importado e salvo no admin." : "Artigo salvo com sucesso.");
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
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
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
            onClick={() => {
              if (showForm) {
                setShowForm(false);
              } else {
                openNewPostForm();
              }
            }}
            className="flex min-h-11 shrink-0 items-center justify-center gap-2 bg-[#B5121B] hover:bg-[#8F0E15] text-white px-6 py-3 rounded-lg font-bold transition-all shadow-md shadow-primary/20"
          >
            <Plus size={20} />
            {showForm ? "Fechar Formulário" : "Novo Artigo Completo"}
          </button>
        </div>

        {/* Formulário Completo de Blog */}
        {showForm && (
          <div className="bg-card text-card-foreground rounded-lg border border-border shadow-lg p-5 sm:p-8 transition-all animate-fadeIn">
            <h2 className="text-xl font-bold text-foreground mb-6 flex items-center gap-2">
              <FileText size={20} className="text-primary" />
              {importingStaticSlug ? "Importar e editar artigo publicado no código" : editingId ? "Editar Artigo" : "Criar Novo Artigo"}
            </h2>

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
                    className="w-full px-4 py-3 rounded-xl border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition font-mono text-base bg-background"
                  />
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
                      onChange={(e) => setFormData({ ...formData, readingTime: parseInt(e.target.value) || 5 })}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="blog-conteudo" className="block text-base font-semibold text-foreground mb-2">Conteúdo do Artigo (Markdown) *</label>
                <textarea
                  id="blog-conteudo"
                  rows={10}
                  required
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Escreva seu artigo utilizando formatação Markdown (títulos ##, listas, negrito, etc.)..."
                  className="w-full px-4 py-3 rounded-xl border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition font-mono text-base"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-4 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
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
                  {importingStaticSlug ? "Salvar no admin" : editingId ? "Salvar Alterações" : "Publicar Artigo"}
                </button>
              </div>
            </form>
            <BlogMarkdownPreview markdown={formData.content} title={formData.title} category={formData.category} readingTime={formData.readingTime} />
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
              placeholder="Buscar por título..."
              aria-label="Buscar artigo por título"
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
                onClick={() => { setSearchQuery(""); setCategoryFilter("todas"); }}
                className="min-h-11 px-6 py-3 rounded-lg border border-border text-foreground font-semibold hover:bg-muted transition"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {postsPagination.pageItems.map((post) => (
                <div key={post.id} className="p-6 hover:bg-background transition flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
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
                    <p className="text-base text-muted-foreground dark:text-muted-foreground font-mono break-all">/{post.slug}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href={`/blog/${post.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-11 px-4 py-2 rounded-lg bg-muted dark:bg-muted hover:bg-border/60 text-foreground font-semibold text-base transition flex items-center gap-1.5"
                    >
                      Ver Artigo
                    </Link>
                    <button
                      onClick={() => handleEditPost(post)}
                      className="min-h-11 px-4 py-2 rounded-lg bg-primary/5 hover:bg-primary/10 text-primary font-semibold text-base transition flex items-center gap-1.5"
                    >
                      <Edit2 size={14} /> {post.source === "static" ? "Importar e editar" : "Editar"}
                    </button>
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

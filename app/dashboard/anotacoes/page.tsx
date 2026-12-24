"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, FileText, Loader2, Search, ShieldAlert, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ListPagination, useListPagination } from "@/components/list-pagination";
import { VocabularyFlashcards } from "@/components/vocabulary-flashcards";

type Note = {
  id: number;
  lessonId: number;
  note: string;
  updatedAt: string;
  deletedByAdminAt: string | null;
  lesson?: { title?: string | null } | null;
};

export default function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Note | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/notes")
      .then(async (response) => {
        if (!response.ok) throw new Error("Não foi possível carregar as anotações.");
        return response.json();
      })
      .then((data) => setNotes(data.notes || []))
      .catch((error) => { const message = error instanceof Error ? error.message : "Erro ao carregar anotações."; setLoadError(message); toast.error(message); })
      .finally(() => setLoading(false));
  }, [reloadCount]);

  const filtered = useMemo(
    () => notes.filter((note) => `${note.lesson?.title || ""} ${note.note}`.toLowerCase().includes(query.toLowerCase())),
    [notes, query],
  );

  const pagination = useListPagination(filtered, 20, [query]);

  async function save(note: Note) {
    setSavingId(note.id);
    try {
      const response = await fetch("/api/notes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId: note.lessonId, note: note.note }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Não foi possível salvar.");
      toast.success("Anotação salva.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar.");
    } finally {
      setSavingId(null);
    }
  }

  async function remove(note: Note) {
    setDeletingId(note.id);
    try {
      const response = await fetch(`/api/notes?lessonId=${note.lessonId}`, { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Não foi possível excluir.");
      setNotes((current) => current.filter((item) => item.id !== note.id));
      setPendingDelete(null);
      toast.success("Anotação excluída com sucesso.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível excluir a anotação.");
    } finally {
      setDeletingId(null);
    }
  }

  function exportNotes() {
    const content = filtered
      .map(
        (note) => `Aula: ${note.lesson?.title || "Aula sem título"}\nAtualizada em: ${new Date(note.updatedAt).toLocaleString("pt-BR")}\n\n${note.deletedByAdminAt ? "(Excluída por um administrador)" : note.note}\n\n---\n`,
      )
      .join("\n");
    const blob = new Blob([content || "Nenhuma anotação encontrada."], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "minhas-anotacoes.txt";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <main className="mx-auto max-w-5xl space-y-6 bg-muted/60 pb-12 text-foreground dark:bg-background dark:text-foreground">
        <header className="flex flex-col justify-between gap-4 border-b border-border pb-6 dark:border-border sm:flex-row sm:items-end">
          <div>
            <p className="section-kicker">Estudo pessoal</p>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground">Minhas anotações</h1>
            <p className="mt-2 text-muted-foreground dark:text-muted-foreground">Pesquise e organize observações feitas nas aulas.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={exportNotes} disabled={loading || Boolean(loadError) || filtered.length === 0} title={filtered.length === 0 ? "Nada para exportar com a busca atual" : undefined} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-bold text-foreground hover:border-brand-500 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 dark:border-border dark:text-muted-foreground">
              <Download size={16} aria-hidden="true" /> Exportar texto
            </button>
            {notes.length === 0 || loading || loadError ? (
              <button type="button" disabled title="Nada para exportar ainda" className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white opacity-50">
                <Download size={16} aria-hidden="true" /> Exportar PDF
              </button>
            ) : (
              <a href="/api/notes/export" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white hover:bg-[#8F0E15]">
                <Download size={16} aria-hidden="true" /> Exportar PDF
              </a>
            )}
          </div>
        </header>

        <VocabularyFlashcards />

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} aria-hidden="true" />
          <input type="search" aria-label="Pesquisar anotações por aula ou conteúdo" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar por aula ou conteúdo..." className="min-h-11 w-full rounded-lg border border-border bg-white px-10 py-3 text-base text-foreground outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-border dark:bg-card" />
        </div>

        {loading ? (
          <div role="status" aria-live="polite" className="flex items-center justify-center gap-2 rounded-lg border border-border bg-white p-12 text-base font-semibold text-muted-foreground dark:border-border dark:bg-card"><Loader2 className="animate-spin text-primary" aria-hidden="true" /> Carregando suas anotações…</div>
        ) : loadError ? (
          <div role="alert" className="empty-state p-6 sm:p-10"><ShieldAlert className="mx-auto mb-3 text-primary" aria-hidden="true" /><h2 className="text-lg font-black text-foreground">Não foi possível carregar suas anotações</h2><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">{loadError} Isso não quer dizer que você não tenha anotações salvas.</p><button type="button" onClick={() => { setLoading(true); setLoadError(null); setReloadCount((count) => count + 1); }} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Tentar novamente</button></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state p-6 sm:p-10"><FileText className="mx-auto mb-3 text-muted-foreground dark:text-muted-foreground" aria-hidden="true" /><h2 className="text-lg font-black text-foreground">{notes.length === 0 ? "Você ainda não possui anotações salvas" : "Nenhuma anotação para esta busca"}</h2><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">{notes.length === 0 ? "As anotações que você fizer nas aulas aparecem aqui para pesquisar e exportar." : "Tente outro termo ou limpe a busca para ver todas as anotações."}</p>{notes.length > 0 && <button type="button" onClick={() => setQuery("")} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Limpar busca</button>}</div>
        ) : (
          <div className="space-y-4">
            {pagination.pageItems.map((note) => (
              <article key={note.id} className="rounded-lg border border-border bg-white p-5 shadow-sm dark:border-border dark:bg-card">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="break-words font-bold text-foreground dark:text-foreground">{note.lesson?.title || "Aula sem título"}</h2>
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground">Atualizada em {new Date(note.updatedAt).toLocaleString("pt-BR")}</p>
                  </div>
                  {!note.deletedByAdminAt && <button onClick={() => setPendingDelete(note)} disabled={deletingId === note.id} aria-label="Excluir anotação" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border-2 border-[#8F0E15] text-[#8F0E15] transition hover:bg-[#8F0E15] hover:text-white disabled:opacity-50 dark:border-[#EF9E9E] dark:text-[#EF9E9E] dark:hover:bg-[#8F0E15] dark:hover:text-white"><Trash2 size={16} aria-hidden="true" /></button>}
                </div>
                {note.deletedByAdminAt ? (
                  <div className="flex items-start gap-2 rounded-lg border border-border bg-muted p-3 text-xs text-muted-foreground dark:border-border dark:bg-card dark:text-muted-foreground"><ShieldAlert size={16} className="mt-0.5 shrink-0" /><span>Esta anotação foi excluída por um administrador em {new Date(note.deletedByAdminAt).toLocaleString("pt-BR")}.</span></div>
                ) : (
                  <>
                    <textarea aria-label={`Texto da anotação da aula ${note.lesson?.title || "sem título"}`} value={note.note} onChange={(event) => setNotes((current) => current.map((item) => item.id === note.id ? { ...item, note: event.target.value } : item))} className="min-h-28 w-full rounded-lg border border-border bg-muted/60 p-3 text-base leading-6 text-foreground outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-border dark:bg-card/60 dark:text-foreground" />
                    <button onClick={() => void save(note)} disabled={savingId === note.id} className="mt-3 w-full sm:w-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 disabled:opacity-60">{savingId === note.id && <Loader2 className="animate-spin" size={14} />} Salvar alteração</button>
                  </>
                )}
              </article>
            ))}
            <ListPagination {...pagination} onPageChange={pagination.setPage} itemLabel="anotações" />
          </div>
        )}
      </main>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Excluir anotação?"
        description="Esta ação removerá a anotação da sua conta. O progresso da aula não será alterado."
        busy={Boolean(pendingDelete && deletingId === pendingDelete.id)}
        onCancel={() => { if (!deletingId) setPendingDelete(null); }}
        onConfirm={() => { if (pendingDelete) void remove(pendingDelete); }}
      />
    </>
  );
}

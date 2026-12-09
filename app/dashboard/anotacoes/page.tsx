"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, FileText, Loader2, Search, ShieldAlert, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";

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
      .catch((error) => toast.error(error instanceof Error ? error.message : "Erro ao carregar anotações."))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(
    () => notes.filter((note) => `${note.lesson?.title || ""} ${note.note}`.toLowerCase().includes(query.toLowerCase())),
    [notes, query],
  );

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
        (note) => `Aula: ${note.lesson?.title || `#${note.lessonId}`}\nAtualizada em: ${new Date(note.updatedAt).toLocaleString("pt-BR")}\n\n${note.deletedByAdminAt ? "(Excluída por um administrador)" : note.note}\n\n---\n`,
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
            <p className="inline-flex w-fit rounded-full border border-border bg-muted px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-primary dark:border-border dark:bg-card dark:text-red-300">Estudo pessoal</p>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground">Central de Anotações</h1>
            <p className="mt-2 text-muted-foreground dark:text-muted-foreground">Pesquise e organize observações feitas nas aulas.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={exportNotes} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-bold text-foreground hover:border-red-500 hover:text-primary dark:border-border dark:text-muted-foreground">
              <Download size={16} aria-hidden="true" /> Exportar texto
            </button>
            <a href="/api/notes/export" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary/90">
              <Download size={16} aria-hidden="true" /> Exportar PDF
            </a>
          </div>
        </header>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar por aula ou conteúdo..." className="w-full rounded-2xl border border-border bg-white dark:border-border px-10 py-3 outline-none focus:border-red-500 dark:border-border dark:bg-card" />
        </div>

        {loading ? (
          <div className="flex justify-center rounded-2xl border bg-white p-12 dark:bg-card"><Loader2 className="animate-spin text-primary" /></div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-white dark:border-border p-12 text-center text-muted-foreground dark:border-border dark:bg-card dark:text-muted-foreground"><FileText className="mx-auto mb-3 text-muted-foreground dark:text-muted-foreground" />Você ainda não possui anotações salvas.</div>
        ) : (
          <div className="space-y-4">
            {filtered.map((note) => (
              <article key={note.id} className="rounded-2xl border border-border bg-white p-5 shadow-sm dark:border-border dark:bg-card">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-foreground dark:text-foreground">{note.lesson?.title || `Aula #${note.lessonId}`}</h2>
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground">Atualizada em {new Date(note.updatedAt).toLocaleString("pt-BR")}</p>
                  </div>
                  {!note.deletedByAdminAt && <button onClick={() => setPendingDelete(note)} disabled={deletingId === note.id} aria-label="Excluir anotação" className="rounded-lg p-2 text-muted-foreground hover:bg-primary/5 hover:text-primary disabled:opacity-50 dark:text-muted-foreground"><Trash2 size={16} aria-hidden="true" /></button>}
                </div>
                {note.deletedByAdminAt ? (
                  <div className="flex items-start gap-2 rounded-xl border border-border bg-muted p-3 text-xs text-muted-foreground dark:border-border dark:bg-card dark:text-muted-foreground"><ShieldAlert size={16} className="mt-0.5 shrink-0" /><span>Esta anotação foi excluída por um administrador em {new Date(note.deletedByAdminAt).toLocaleString("pt-BR")}.</span></div>
                ) : (
                  <>
                    <textarea value={note.note} onChange={(event) => setNotes((current) => current.map((item) => item.id === note.id ? { ...item, note: event.target.value } : item))} className="min-h-28 w-full rounded-xl border border-border bg-muted/60 p-3 text-sm text-foreground outline-none focus:border-red-500 dark:border-border dark:bg-card/60 dark:text-border" />
                    <button onClick={() => void save(note)} disabled={savingId === note.id} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary/90 disabled:opacity-60">{savingId === note.id && <Loader2 className="animate-spin" size={14} />} Salvar alteração</button>
                  </>
                )}
              </article>
            ))}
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

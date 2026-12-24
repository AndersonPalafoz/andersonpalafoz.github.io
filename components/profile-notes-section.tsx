"use client";

import { useEffect, useState } from "react";
import { BookOpen, Clock, Inbox, Loader2, StickyNote, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";

interface LessonNote {
  id: number;
  lessonId: number;
  note: string;
  lessonTitle: string;
  createdAt: string;
  updatedAt: string;
  deletedByAdminAt: string | null;
  deletedByAdminEmail: string | null;
}

export function ProfileNotesSection() {
  const [notes, setNotes] = useState<LessonNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<LessonNote | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  async function deleteNote(note: LessonNote) {
    if (note.deletedByAdminAt || deletingId !== null) return;

    setDeletingId(note.id);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/notes?lessonId=${note.lessonId}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível excluir a anotação.");
      setNotes((current) => current.filter((item) => item.id !== note.id));
    } catch {
      setDeleteError("Não foi possível excluir a anotação. Ela continua na lista; tente de novo.");
    } finally {
      setDeletingId(null);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dashboard/notes", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Não foi possível carregar as anotações.");
        if (!cancelled) setNotes(payload.notes || []);
      })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [reloadCount]);

  if (loading) return <div role="status" aria-live="polite" className="surface-card flex items-center justify-center gap-2 p-8 text-base text-muted-foreground"><Loader2 className="animate-spin" size={18} aria-hidden="true" /> Consultando anotações persistidas…</div>;
  if (error) return <div role="alert" className="surface-card space-y-3 p-6 text-center sm:p-8"><h3 className="text-base font-black text-foreground">Não foi possível consultar suas anotações de aulas</h3><p className="text-base leading-6 text-muted-foreground">Isso não quer dizer que você não tenha anotações salvas.</p><button type="button" onClick={() => { setLoading(true); setError(false); setReloadCount((count) => count + 1); }} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Tentar novamente</button></div>;

  return (
    <section className="surface-card space-y-5 p-6 sm:p-8" aria-labelledby="notes-title">
      <div className="flex flex-col gap-3 border-b border-border/70 pb-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-2"><StickyNote className="text-primary" size={20} /><div><h2 id="notes-title" className="text-base font-black text-foreground">Anotações de aulas</h2><p className="mt-1 text-base text-muted-foreground">Somente registros persistidos na sua conta.</p></div></div><span className="rounded-full bg-muted px-3 py-1 text-base font-bold text-muted-foreground">{notes.length} {notes.length === 1 ? "registro" : "registros"}</span></div>
      {notes.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-8 text-center"><Inbox className="mx-auto text-muted-foreground" size={25} /><p className="mt-3 text-base font-bold text-foreground">Nenhuma anotação persistida.</p><p className="mt-1 text-base leading-5 text-muted-foreground">Anotações salvas em outro dispositivo ou apenas no navegador não são exibidas aqui, pois não são dados confirmados no banco.</p></div> : <div className="space-y-3">{notes.map((note) => <article key={note.id} className="rounded-2xl border border-border/70 bg-muted/20 p-4"><div className="flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2.5 py-1 text-base font-bold text-primary dark:bg-brand-950/50 dark:text-brand-300"><BookOpen size={12} /> {note.lessonTitle}</span><span className="inline-flex items-center gap-1 text-base text-muted-foreground"><Clock size={12} /> Atualizada em {new Date(note.updatedAt).toLocaleDateString("pt-BR")}</span>{!note.deletedByAdminAt && <button type="button" onClick={() => setPendingDelete(note)} disabled={deletingId !== null} className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full border border-primary/25 px-3 py-2 text-base font-bold text-primary transition hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-60 dark:border-primary/30 dark:text-brand-300 dark:hover:bg-primary/15" aria-label={`Excluir anotação da aula ${note.lessonTitle}`}><Trash2 size={14} /> {deletingId === note.id ? "Excluindo…" : "Excluir"}</button>}</div>{note.deletedByAdminAt ? <p className="mt-3 rounded-xl border border-warn-200 bg-warn-50 p-3 text-base font-semibold leading-5 text-warn-800 dark:border-warn-900/50 dark:bg-warn-950/30 dark:text-warn-300">Excluído por um administrador{note.deletedByAdminEmail ? ` (${note.deletedByAdminEmail})` : ""} em {new Date(note.deletedByAdminAt).toLocaleString("pt-BR")}.</p> : <p className="mt-3 whitespace-pre-wrap break-words text-base font-semibold leading-6 text-foreground">{note.note}</p>}</article>)}</div>}
      {deleteError && <p role="alert" className="rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-base font-semibold text-primary dark:text-brand-300">{deleteError}</p>}
      <ConfirmDialog open={pendingDelete !== null} title={pendingDelete ? `Excluir a anotação da aula “${pendingDelete.lessonTitle}”?` : ""} description="Esta ação não pode ser desfeita." confirmLabel="Excluir anotação" busy={deletingId !== null} onConfirm={() => { const target = pendingDelete; setPendingDelete(null); if (target) void deleteNote(target); }} onCancel={() => setPendingDelete(null)} />
    </section>
  );
}

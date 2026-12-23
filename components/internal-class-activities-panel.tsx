"use client";

import { FormEvent, useState } from "react";
import { Edit3, Loader2, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useModalA11y } from "@/components/use-modal-a11y";

type Activity = { id: number; title: string; description?: string | null; dueDate: string | Date | null };

type Props = { activities: Activity[]; onChanged: () => Promise<void> };

export function InternalClassActivitiesPanel({ activities, onChanged }: Props) {
  const [editing, setEditing] = useState<Activity | null>(null);
  const editActivityRef = useModalA11y<HTMLFormElement>(Boolean(editing), () => setEditing(null));
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Activity | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const data = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/atividades", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editing.id, title: String(data.get("title") || ""), description: String(data.get("description") || ""), dueDate: String(data.get("dueDate") || "") || null }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível atualizar a atividade.");
      setEditing(null);
      await onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível atualizar a atividade.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(activity: Activity) {
    setDeletingId(activity.id);
    setError("");
    try {
      const response = await fetch(`/api/admin/atividades?id=${activity.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível excluir a atividade.");
      await onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível excluir a atividade.");
    } finally {
      setDeletingId(null);
    }
  }

  return <div className="mt-5 flex flex-col gap-3">
    {activities.length ? activities.map((activity) => <div key={activity.id} className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="break-words font-bold text-foreground">{activity.title}</p><p className="text-base text-muted-foreground">{activity.dueDate ? `Prazo: ${new Date(activity.dueDate).toLocaleDateString("pt-BR")}` : "Sem prazo definido"}</p></div><div className="flex items-center gap-2"><button type="button" onClick={() => setEditing(activity)} className="inline-flex min-h-11 items-center gap-1 rounded-full border border-border px-3 py-2 text-base font-bold text-foreground hover:bg-muted"><Edit3 size={13} aria-hidden="true" />Editar</button><button type="button" onClick={() => setPendingDelete(activity)} disabled={deletingId === activity.id} className="inline-flex min-h-11 items-center gap-1 rounded-full border border-destructive/30 px-3 py-2 text-base font-bold text-destructive hover:bg-destructive/10 disabled:opacity-60"><Trash2 size={13} aria-hidden="true" />{deletingId === activity.id ? "Excluindo" : "Excluir"}</button></div></div>) : <p className="py-8 text-base text-muted-foreground">Nenhuma atividade cadastrada nesta turma.</p>}
    {error && !editing && <p role="alert" className="break-words text-base font-semibold text-destructive">{error}</p>}
    {editing && <div className="modal-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setEditing(null)}><form ref={editActivityRef} tabIndex={-1} onSubmit={save} className="modal-panel w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="edit-activity-title"><div className="flex items-start justify-between gap-4"><div><h2 id="edit-activity-title" className="text-xl font-black text-foreground">Editar atividade</h2><p className="mt-1 text-base text-muted-foreground">Atualize os dados desta atividade.</p></div><button type="button" onClick={() => setEditing(null)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-2 text-muted-foreground hover:bg-muted" aria-label="Fechar edição da atividade"><X size={18} /></button></div><div className="mt-6 grid gap-4"><label className="grid gap-1.5 text-base font-semibold text-foreground">Título<input name="title" required defaultValue={editing.title} className="rounded-xl border border-border bg-background px-3 py-2.5 font-normal" /></label><label className="grid gap-1.5 text-base font-semibold text-foreground">Descrição<textarea name="description" defaultValue={editing.description ?? ""} className="min-h-24 rounded-xl border border-border bg-background px-3 py-2.5 font-normal" /></label><label className="grid gap-1.5 text-base font-semibold text-foreground">Prazo<input name="dueDate" type="date" defaultValue={editing.dueDate ? String(editing.dueDate).slice(0, 10) : ""} className="rounded-xl border border-border bg-background px-3 py-2.5 font-normal" /></label></div>{error && <p role="alert" className="mt-4 break-words text-base font-semibold text-destructive">{error}</p>}<div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setEditing(null)} className="min-h-11 rounded-full border border-border px-4 py-2 text-base font-bold text-foreground hover:bg-muted">Cancelar</button><button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-primary px-4 py-2 text-base font-bold text-white disabled:opacity-60">{saving ? "Salvando..." : "Salvar atividade"}</button></div></form></div>}
    <ConfirmDialog open={pendingDelete !== null} title={pendingDelete ? `Excluir a atividade “${pendingDelete.title}”?` : ""} description="O histórico de progresso associado será removido." confirmLabel="Excluir atividade" busy={deletingId !== null} onConfirm={() => { const target = pendingDelete; setPendingDelete(null); if (target) void remove(target); }} onCancel={() => setPendingDelete(null)} />
  </div>;
}

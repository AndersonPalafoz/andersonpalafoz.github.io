"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { CalendarPlus, Edit3, Loader2, Save, Trash2, X } from "lucide-react";
import { attendanceRuleLabel, type ExcusedAttendancePolicy } from "@/lib/attendance-rule";

type Attendance = { id: number; sessionId: number; studentId: number; status: string; notes?: string | null };
type Session = { id: number; title: string; scheduledAt: string | Date };
type Student = { id: number; name: string | null; email: string | null };

type Props = { offerId: number; sessions: Session[]; students: Student[]; attendances: Attendance[]; onChanged: () => Promise<void>; excusedAttendancePolicy?: ExcusedAttendancePolicy };

export function InternalClassAttendancePanel({ offerId, sessions, students, attendances, onChanged, excusedAttendancePolicy }: Props) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Attendance | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [newCall, setNewCall] = useState({ title: "", scheduledAt: "", durationMinutes: "60" });
  const [drafts, setDrafts] = useState<Record<string, { status: string; notes: string }>>({});
  function cancelNewCall() { setCreating(false); setNewCall({ title: "", scheduledAt: "", durationMinutes: "60" }); setDrafts({}); }
  function updateDraft(studentId: number, field: "status" | "notes", value: string) { setDrafts((current) => ({ ...current, [String(studentId)]: { status: current[String(studentId)]?.status || "present", notes: current[String(studentId)]?.notes || "", [field]: value } })); }
  async function saveNewCall() {
    if (!newCall.title.trim() || !newCall.scheduledAt) { setError("Informe o título e a data/horário da chamada."); return; }
    if (students.length === 0) { setError("Vincule alunos à turma antes de lançar a chamada."); return; }
    const duration = Number(newCall.durationMinutes);
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) { setError("A duração deve ficar entre 1 e 1440 minutos."); return; }
    setSavingNew(true); setError("");
    try {
      const response = await fetch("/api/admin/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ offerId, title: newCall.title, scheduledAt: new Date(newCall.scheduledAt).toISOString(), durationMinutes: Number(newCall.durationMinutes), attendanceRecords: students.map((student) => ({ studentId: student.id, status: drafts[String(student.id)]?.status || "present", notes: drafts[String(student.id)]?.notes || "" })) }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível criar a chamada.");
      cancelNewCall();
      try { await onChanged(); } catch { setError("Chamada salva, mas a lista não recarregou. Atualize a página antes de lançar outra."); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível criar a chamada."); } finally { setSavingNew(false); }
  }

  async function updateAttendance(attendance: Attendance, status: string) {
    setSavingId(attendance.id); setError("");
    try {
      const response = await fetch("/api/admin/attendance", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ attendanceId: attendance.id, sessionId: attendance.sessionId, offerId, status, notes: attendance.notes }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível atualizar a presença.");
      setEditingId(null);
      try { await onChanged(); } catch { setError("Presença salva, mas a lista não recarregou. Atualize a página."); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível atualizar a presença."); } finally { setSavingId(null); }
  }

  async function deleteAttendance(attendance: Attendance) {
    setDeletingId(attendance.id); setError("");
    try {
      const response = await fetch("/api/admin/attendance", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ attendanceId: attendance.id, sessionId: attendance.sessionId, offerId }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível excluir a presença.");
      try { await onChanged(); } catch { setError("Registro excluído, mas a lista não recarregou. Atualize a página."); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível excluir a presença."); } finally { setDeletingId(null); }
  }

  return <div className="mt-5 flex flex-col gap-3">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/15 bg-primary/5 p-4 dark:border-brand-950/40 dark:bg-brand-950/10"><div><p className="font-black text-primary dark:text-brand-300">Lançamento em lote</p><p className="text-base text-muted-foreground">Registre presente, ausente, atrasado ou justificado. {attendanceRuleLabel(excusedAttendancePolicy)}</p></div><button type="button" onClick={() => setCreating(true)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-3 py-2 text-base font-bold text-white hover:bg-primary/90"><CalendarPlus size={15} /> Nova chamada</button></div>
    {creating && students.length === 0 && <p role="status" className="rounded-xl border border-dashed border-border p-6 text-center text-base text-muted-foreground">Nenhum aluno vinculado a esta turma. Vincule alunos antes de lançar a chamada.</p>}{creating && <div className="overflow-hidden rounded-xl border border-border"><div className="flex flex-wrap items-end gap-3 border-b border-border bg-muted/40 p-4"><label className="grid gap-1 text-base font-bold uppercase tracking-wide text-muted-foreground">Título<input value={newCall.title} onChange={(event) => setNewCall({ ...newCall, title: event.target.value })} placeholder="Aula 01" className="rounded-lg border border-border bg-background px-3 py-2 text-base normal-case" /></label><label className="grid gap-1 text-base font-bold uppercase tracking-wide text-muted-foreground">Data e hora<input type="datetime-local" value={newCall.scheduledAt} onChange={(event) => setNewCall({ ...newCall, scheduledAt: event.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-base normal-case" /></label><label className="grid gap-1 text-base font-bold uppercase tracking-wide text-muted-foreground">Duração (min)<input type="number" min="1" max="1440" value={newCall.durationMinutes} onChange={(event) => setNewCall({ ...newCall, durationMinutes: event.target.value })} className="min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-base normal-case" /></label><div className="flex gap-2"><button type="button" disabled={savingNew || students.length === 0} onClick={() => void saveNewCall()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-3 py-2 text-base font-bold text-white disabled:opacity-60"><Save size={15} />Salvar chamada</button><button type="button" disabled={savingNew} onClick={cancelNewCall} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 py-2 text-base font-bold hover:bg-background"><X size={15} />Cancelar</button></div></div><p className="px-4 pb-2 pt-1 text-base font-semibold text-muted-foreground md:hidden">Role para o lado para ver todas as colunas →</p><div className="overflow-x-auto" tabIndex={0} aria-label="Tabela de nova chamada com rolagem horizontal"><table className="min-w-[650px] w-full text-left text-base"><caption className="sr-only">Nova chamada: status e justificativa ou anotação por aluno</caption><thead className="bg-muted/30 text-base uppercase tracking-wide text-muted-foreground"><tr><th scope="col" className="p-3">Aluno</th><th scope="col" className="p-3">Status</th><th scope="col" className="p-3">Justificativa / anotação</th></tr></thead><tbody className="divide-y divide-border">{students.map((student) => { const draft = drafts[String(student.id)] || { status: "present", notes: "" }; return <tr key={student.id}><td className="break-words p-3 font-bold">{student.name || "Aluno sem nome"}</td><td className="p-3"><select aria-label={`Status de ${student.name || "aluno sem nome"}`} value={draft.status} onChange={(event) => updateDraft(student.id, "status", event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-2 py-2 text-base"><option value="present">Presente</option><option value="absent">Ausente</option><option value="late">Atrasado</option><option value="justified">Justificada</option></select></td><td className="p-3"><input aria-label={`Justificativa ou anotação de ${student.name || "aluno sem nome"}`} value={draft.notes} onChange={(event) => updateDraft(student.id, "notes", event.target.value)} placeholder="Motivo ou anotação" className="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-base" /></td></tr>; })}</tbody></table></div></div>}
    {error && <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-base font-semibold text-destructive">{error}</p>}
    {attendances.length ? attendances.map((attendance) => {
      const student = students.find((item) => item.id === attendance.studentId);
      const session = sessions.find((item) => item.id === attendance.sessionId);
      const label = attendance.status === "present" ? "Presente" : attendance.status === "late" ? "Atrasado" : attendance.status === "justified" ? "Justificada" : "Ausente";
      return <div key={attendance.id} className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-bold text-foreground">{student?.name || "Aluno não identificado"}</p><p className="text-base text-muted-foreground">{session?.title || "Sessão não identificada"} · {session ? new Date(session.scheduledAt).toLocaleDateString("pt-BR") : ""}</p></div><div className="flex flex-wrap items-center gap-2">{editingId === attendance.id ? <select autoFocus value={attendance.status} onChange={(event) => void updateAttendance(attendance, event.target.value)} disabled={savingId === attendance.id} className="min-h-11 rounded-lg border border-border bg-background px-2 py-2 text-base font-bold"><option value="present">Presente</option><option value="absent">Ausente</option><option value="late">Atrasado</option><option value="justified">Justificada</option></select> : <span className="rounded-full bg-muted px-2.5 py-1 text-base font-bold text-muted-foreground">{label}</span>}<button type="button" onClick={() => setEditingId(attendance.id)} disabled={savingId === attendance.id} className="inline-flex min-h-11 items-center gap-1 rounded-full border border-border px-3 py-2 text-base font-bold text-foreground hover:bg-muted"><Edit3 size={13} aria-hidden="true" />Editar</button><button type="button" onClick={() => setPendingDelete(attendance)} disabled={deletingId === attendance.id} className="inline-flex min-h-11 items-center gap-1 rounded-full border border-destructive/30 px-3 py-2 text-base font-bold text-destructive hover:bg-destructive/10 disabled:opacity-60">{deletingId === attendance.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} aria-hidden="true" />}Excluir</button></div></div>;
    }) : <p className="rounded-xl border border-dashed border-border px-4 py-8 text-base text-muted-foreground">Nenhum registro de presença nesta turma.</p>}
    <ConfirmDialog open={pendingDelete !== null} title="Excluir este registro de presença?" description="O registro será removido da chamada desta turma." confirmLabel="Excluir registro" busy={deletingId !== null} onConfirm={() => { const target = pendingDelete; setPendingDelete(null); if (target) void deleteAttendance(target); }} onCancel={() => setPendingDelete(null)} />
  </div>;
}

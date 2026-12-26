"use client";

import { isTeacherOrAdminRole } from "@/lib/role-capabilities";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCheck, ChevronLeft, Download, Edit3, FileText, Loader2, Trash2, Users, Filter, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useAuth } from "@/lib/hooks/useAuth";
import { attendanceStatusLabel, buildAttendanceCsv } from "@/lib/attendance-export";
import { filterAttendanceRecords } from "@/lib/attendance-filters";
import { buildBulkAttendancePayload } from "@/lib/attendance-bulk";
import { attendanceRuleLabel, countAttendanceByPolicy, type ExcusedAttendancePolicy } from "@/lib/attendance-rule";

interface AttendanceRecord {
  attendanceId: number;
  studentId: number;
  sessionId: number;
  offerId: number | null;
  sessionTitle: string;
  scheduledAt: string;
  courseTitle: string | null;
  studentName: string | null;
  studentEmail: string | null;
  status: string;
  notes: string | null;
  source?: "internal" | "external";
  externalClassId?: number | null;
  excusedPolicy?: ExcusedAttendancePolicy;
}

function escapeHtml(value: string | null) {
  return (value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export default function AdminChamadaPage() {
  const { user, isLoading: authLoading } = useAuth(true);
  const router = useRouter();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [batchSaving, setBatchSaving] = useState<"present" | "absent" | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingBulkStatus, setPendingBulkStatus] = useState<"present" | "absent" | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editStatus, setEditStatus] = useState("present");
  const [editNotes, setEditNotes] = useState("");
  const [savingId, setSavingId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AttendanceRecord | null>(null);

  useEffect(() => {
    if (!authLoading && user && !isTeacherOrAdminRole(user.role)) router.replace("/");
  }, [authLoading, router, user]);

  const loadRecords = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const response = await fetch("/api/admin/attendance", { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Não foi possível carregar a frequência.");
      setRecords(payload.records || []);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Não foi possível carregar a frequência.";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user) {
      const timer = window.setTimeout(() => void loadRecords(), 0);
      return () => window.clearTimeout(timer);
    }
  }, [authLoading, user]);

  const availableCourses = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      if (r.courseTitle) set.add(r.courseTitle);
    }
    return Array.from(set).sort();
  }, [records]);

  const visibleRecords = useMemo(() => filterAttendanceRecords(records, { status: statusFilter, courseTitle: courseFilter, startDate, endDate }), [records, statusFilter, courseFilter, startDate, endDate]);

  const attendanceRates = countAttendanceByPolicy(visibleRecords);
  const presentCount = attendanceRates.present + attendanceRates.late;
  // Só justificadas neutras no recorte: sem percentual (nunca 0% punindo).
  const attendanceRate = attendanceRates.attendancePercent === null ? null : Math.round(attendanceRates.attendancePercent);
  const internalVisibleRecords = visibleRecords.filter((record) => record.source !== "external");
  const ruleLabel = attendanceRates.policies.length !== 1
    ? "Frequência: presente e atrasado contam como presença; a justificada segue a regra de cada turma (conta como falta no padrão ou é neutra e sai do cálculo)."
    : attendanceRuleLabel(attendanceRates.excusedPolicy);

  const handleBulkStatus = async (status: "present" | "absent") => {
    if (!internalVisibleRecords.length) {
      toast.error("Nenhum registro de turma interna no recorte: chamada externa se edita na turma externa.");
      return;
    }
    try {
      setBatchSaving(status);
      const response = await fetch("/api/admin/attendance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bulkUpdate", records: buildBulkAttendancePayload(internalVisibleRecords, status) }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Não foi possível atualizar a chamada.");
      setRecords((current) => current.map((record) => internalVisibleRecords.some((selected) => selected.attendanceId === record.attendanceId && selected.sessionId === record.sessionId) ? { ...record, status } : record));
      const markedCount = payload.updated || internalVisibleRecords.length;
      toast.success(markedCount === 1 ? `1 aluno marcado como ${status === "present" ? "presente" : "ausente"}.` : `${markedCount} alunos marcados como ${status === "present" ? "presentes" : "ausentes"}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível atualizar a chamada.");
    } finally {
      setBatchSaving(null);
    }
  };

  const startEdit = (record: AttendanceRecord) => {
    setEditingId(record.attendanceId);
    setEditStatus(record.status);
    setEditNotes(record.notes || "");
  };

  const saveRecord = async (record: AttendanceRecord) => {
    if (!record.offerId) { toast.error("Registro sem turma vinculada: edite pela turma interna."); return; }
    try {
      setSavingId(record.attendanceId);
      const response = await fetch("/api/admin/attendance", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ attendanceId: record.attendanceId, sessionId: record.sessionId, offerId: record.offerId, status: editStatus, notes: editNotes }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Não foi possível atualizar a presença.");
      setRecords((current) => current.map((item) => item.attendanceId === record.attendanceId ? { ...item, status: editStatus, notes: editNotes.trim() || null } : item));
      setEditingId(null);
      toast.success("Presença atualizada.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível atualizar a presença.");
    } finally { setSavingId(null); }
  };

  const deleteRecord = async (record: AttendanceRecord) => {
    if (!record.offerId) { toast.error("Registro sem turma vinculada: exclua pela turma interna."); return; }
    try {
      setSavingId(record.attendanceId);
      const response = await fetch("/api/admin/attendance", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ attendanceId: record.attendanceId, sessionId: record.sessionId, offerId: record.offerId }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Não foi possível excluir a presença.");
      setRecords((current) => current.filter((item) => item.attendanceId !== record.attendanceId));
      toast.success("Registro de presença excluído.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível excluir a presença.");
    } finally { setSavingId(null); }
  };

  const exportCSV = () => {
    const blob = new Blob([buildAttendanceCsv(visibleRecords)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `relatorio_presenca_filtrado_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(visibleRecords.length === 1 ? "1 registro exportado em CSV com os filtros aplicados." : `${visibleRecords.length} registros exportados em CSV com os filtros aplicados.`);
  };

  const exportPDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("Permita popups para gerar o PDF.");
      return;
    }
    const rows = visibleRecords.map((record) => `<tr><td>${escapeHtml(record.sessionTitle)}</td><td>${escapeHtml(new Date(record.scheduledAt).toLocaleString("pt-BR"))}</td><td>${escapeHtml(record.courseTitle)}</td><td>${escapeHtml(record.studentName || record.studentEmail)}</td><td>${escapeHtml(attendanceStatusLabel(record.status))}</td></tr>`).join("");
    printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Relatório de Frequência Filtrado</title><style>@page{size:landscape;margin:12mm}body{font-family:Arial,sans-serif;padding:24px;color:#333;font-size:16px;line-height:1.5}h1{color:#B5121B;border-bottom:2px solid #B5121B;padding-bottom:10px}p{font-size:16px;color:#555}table{width:100%;border-collapse:collapse;margin-top:22px}thead{display:table-header-group}tr{break-inside:avoid}th,td{border:1px solid #ddd;padding:9px;text-align:left;font-size:16px}th{background:#B5121B;color:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.footer{margin-top:28px;border-top:1px solid #eee;padding-top:12px;font-size:16px;color:#666}</style></head><body><h1>Relatório de Frequência</h1><p>Anderson Palafoz — Ensino de Inglês · Emitido em ${escapeHtml(new Date().toLocaleString("pt-BR"))}</p><p>Taxa de presença no recorte: ${attendanceRate === null ? "sem percentual (só justificadas neutras)" : `${attendanceRate}%`} · Registros filtrados: ${visibleRecords.length} · Base do cálculo: ${attendanceRates.countedTotal} registro(s)</p><p>${escapeHtml(ruleLabel)}</p><table><thead><tr><th>Sessão</th><th>Data</th><th>Curso</th><th>Aluno</th><th>Status</th></tr></thead><tbody>${rows || "<tr><td colspan=5>Nenhum registro encontrado para os filtros selecionados.</td></tr>"}</tbody></table><div class="footer">Documento gerado a partir dos registros armazenados na plataforma.</div><script>window.print()</script></body></html>`);
    printWindow.document.close();
    toast.success("Relatório preparado para impressão ou salvamento em PDF.");
  };

  if (authLoading || (loading && records.length === 0 && !loadError)) return <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3"><Loader2 className="animate-spin text-primary" size={36} /><p className="text-base font-semibold text-muted-foreground">Carregando registros de chamada...</p></div>;
  if (!user || (!isTeacherOrAdminRole(user.role))) return null;

  return (
    <div className="min-h-screen bg-background pb-12">
      <header className="border-b border-border bg-card text-card-foreground"><div className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><Link href="/admin" className="mb-3 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-muted-foreground hover:text-primary"><ChevronLeft size={16} /> Painel administrativo</Link><h1 className="text-3xl font-black tracking-tight text-foreground">Chamada e frequência</h1><p className="mt-2 text-base text-muted-foreground">Filtre por turma, status e período antes de exportar o relatório oficial. {ruleLabel}</p></div></header>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3"><div className="rounded-lg border border-border bg-card text-card-foreground p-5 shadow-sm"><p className="text-base font-bold uppercase text-muted-foreground">Registros no recorte</p><p className="mt-2 text-3xl font-black">{visibleRecords.length}</p></div><div className="rounded-lg border border-border bg-card text-card-foreground p-5 shadow-sm"><p className="text-base font-bold uppercase text-muted-foreground">Presentes</p><p className="mt-2 text-3xl font-black text-success-700">{presentCount}</p></div><div className="rounded-lg border border-border bg-card text-card-foreground p-5 shadow-sm"><p className="text-base font-bold uppercase text-muted-foreground">Taxa no recorte</p><p className="mt-2 text-3xl font-black text-primary">{attendanceRate === null ? "—" : `${attendanceRate}%`}</p></div></section>

        <section className="rounded-lg border border-border bg-card text-card-foreground p-5 shadow-sm sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-foreground"><Filter size={18} className="text-primary" /> Filtros Avançados de Exportação</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="chamada-status" className="block text-base font-bold text-muted-foreground mb-1">Status de Presença</label>
              <select id="chamada-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full h-11 rounded-lg border border-border bg-card text-card-foreground px-3 text-base">
                <option value="all">Todos os status</option>
                <option value="present">Presentes</option>
                <option value="absent">Ausentes</option>
                <option value="late">Atrasados</option>
                <option value="justified">Justificados</option>
              </select>
            </div>
            <div>
              <label htmlFor="chamada-curso" className="block text-base font-bold text-muted-foreground mb-1">Turma / Curso</label>
              <select id="chamada-curso" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="w-full h-11 rounded-lg border border-border bg-card text-card-foreground px-3 text-base">
                <option value="all">Todas as turmas</option>
                {availableCourses.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="chamada-inicio" className="block text-base font-bold text-muted-foreground mb-1">Data Inicial</label>
              <input id="chamada-inicio" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full h-11 rounded-lg border border-border bg-card text-card-foreground px-3 text-base" />
            </div>
            <div>
              <label htmlFor="chamada-fim" className="block text-base font-bold text-muted-foreground mb-1">Data Final</label>
              <input id="chamada-fim" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full h-11 rounded-lg border border-border bg-card text-card-foreground px-3 text-base" />
            </div>
          </div>
          {(statusFilter !== "all" || courseFilter !== "all" || startDate || endDate) && (
            <div className="flex justify-end"><button onClick={() => { setStatusFilter("all"); setCourseFilter("all"); setStartDate(""); setEndDate(""); }} className="inline-flex min-h-11 items-center text-base font-bold text-primary hover:underline">Limpar filtros</button></div>
          )}
        </section>

        {loadError && records.length === 0 ? (
          <section className="rounded-lg border border-primary/25 bg-primary/5 p-8 text-center space-y-4">
            <p className="text-base font-bold text-brand-900 dark:text-brand-100">Falha ao carregar dados de chamada</p>
            <p className="text-base text-primary max-w-md mx-auto">{loadError}</p>
            <Button onClick={() => void loadRecords()} className="bg-primary text-white hover:bg-[#8F0E15]">Tentar novamente</Button>
          </section>
        ) : (
          <section className="rounded-lg border border-border bg-card text-card-foreground p-5 shadow-sm sm:p-6"><div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/5 text-primary"><Users size={22} /></div><div><h2 className="text-lg font-black">Registros de presença filtrados</h2><p className="text-base text-muted-foreground">Ações em massa aplicam-se aos alunos do recorte atual.</p></div></div><div className="flex flex-wrap gap-2"><Button onClick={() => setPendingBulkStatus("present")} disabled={batchSaving !== null || internalVisibleRecords.length === 0} title={internalVisibleRecords.length === 0 ? "Chamada externa se edita na turma externa" : undefined} variant="outline" className="h-11 gap-2 border-success-200 text-success-700 hover:bg-success-50"><CheckCheck size={16} /> {batchSaving === "present" ? "Salvando..." : "Selecionar Todos: Presentes"}</Button><Button onClick={() => setPendingBulkStatus("absent")} disabled={batchSaving !== null || internalVisibleRecords.length === 0} title={internalVisibleRecords.length === 0 ? "Chamada externa se edita na turma externa" : undefined} variant="destructive" className="h-11 gap-2 font-bold"><UserX size={16} /> {batchSaving === "absent" ? "Salvando..." : "Selecionar Todos: Ausentes"}</Button><Button onClick={exportCSV} disabled={visibleRecords.length === 0} title={visibleRecords.length === 0 ? "Nada para exportar com os filtros atuais" : undefined} variant="outline" className="h-11 gap-2 disabled:opacity-50"><Download size={16} className="text-primary" /> Exportar CSV</Button><Button onClick={exportPDF} disabled={visibleRecords.length === 0} title={visibleRecords.length === 0 ? "Nada para exportar com os filtros atuais" : undefined} className="h-11 gap-2 bg-primary text-white hover:bg-[#8F0E15] disabled:opacity-50"><FileText size={16} /> Exportar PDF</Button></div></div>{visibleRecords.length === 0 ? <div className="empty-state mt-6 p-6 sm:p-8"><h3 className="text-lg font-black text-foreground">Nenhum registro para estes filtros</h3><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">Nenhum registro de presença corresponde ao status, curso e período selecionados. Limpe os filtros para ver todos os registros carregados.</p><button type="button" onClick={() => { setStatusFilter("all"); setCourseFilter("all"); setStartDate(""); setEndDate(""); }} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Limpar filtros</button></div> : <div className="mt-6 overflow-x-auto"><table className="dashboard-history-table w-full text-left text-base"><thead className="border-b border-border text-base uppercase tracking-wide text-muted-foreground"><tr><th className="pb-3 pr-4">Sessão</th><th className="pb-3 pr-4">Data</th><th className="pb-3 pr-4">Curso</th><th className="pb-3 pr-4">Aluno</th><th className="pb-3">Status</th></tr></thead><tbody className="divide-y divide-border/70">{visibleRecords.map((record, index) => <tr key={`${record.sessionId}-${record.studentEmail}-${index}`}><td data-label="Sessão" className="py-4 pr-4 font-bold text-foreground">{record.sessionTitle}</td><td data-label="Data" className="py-4 pr-4 text-muted-foreground">{new Date(record.scheduledAt).toLocaleString("pt-BR")}</td><td data-label="Curso" className="py-4 pr-4 text-muted-foreground">{record.courseTitle || "Sem curso"}</td><td data-label="Aluno" className="py-4 pr-4"><p className="font-semibold text-foreground">{record.studentName || "Sem nome"}</p><p className="text-base text-muted-foreground">{record.studentEmail}</p></td><td data-label="Status" className="py-4">{editingId === record.attendanceId ? <div className="flex min-w-56 flex-col gap-2"><select aria-label="Status de presença" value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className="min-h-11 rounded-lg border border-border bg-card px-2 py-2 text-base font-bold"><option value="present">Presente</option><option value="absent">Ausente</option><option value="late">Atrasado</option><option value="justified">Justificado</option></select><input aria-label="Anotação da presença" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder="Anotação (opcional)" className="min-h-11 rounded-lg border border-border bg-card px-3 py-2 text-base" /><div className="flex gap-2"><button type="button" onClick={() => void saveRecord(record)} disabled={savingId === record.attendanceId} className="inline-flex min-h-11 items-center rounded-lg bg-primary px-3 py-2 text-base font-bold text-white disabled:opacity-60">{savingId === record.attendanceId ? "Salvando..." : "Salvar"}</button><button type="button" onClick={() => setEditingId(null)} disabled={savingId === record.attendanceId} className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 py-2 text-base font-bold">Cancelar</button></div></div> : <div className="flex flex-wrap items-center gap-2"><span className={`rounded-lg px-2.5 py-1 text-base font-bold ${record.status === "present" ? "bg-success-50 text-success-700" : record.status === "absent" ? "bg-primary/5 text-primary" : "bg-warn-50 text-warn-700"}`}>{attendanceStatusLabel(record.status)}</span>{record.notes && <span className="text-base text-muted-foreground">{record.notes}</span>}{record.source === "external" ? <Link href={`/professor/turmas-externas/${record.externalClassId}`} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border px-3 py-2 text-base font-bold hover:bg-muted"><Edit3 size={15} aria-hidden="true" />Editar na turma externa</Link> : <><button type="button" onClick={() => startEdit(record)} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border px-3 py-2 text-base font-bold hover:bg-muted"><Edit3 size={15} aria-hidden="true" />Editar</button><button type="button" onClick={() => setPendingDelete(record)} disabled={savingId === record.attendanceId} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-destructive/30 px-3 py-2 text-base font-bold text-destructive hover:bg-destructive/10 disabled:opacity-60"><Trash2 size={15} aria-hidden="true" />Excluir</button></>}</div>}</td></tr>)}</tbody></table></div>}</section>
        )}
      </div>
      <ConfirmDialog
        open={pendingBulkStatus !== null}
        title={pendingBulkStatus === "present" ? "Marcar todos como presentes?" : "Marcar todos como ausentes?"}
        description={`Isso altera o status de ${internalVisibleRecords.length === 1 ? "1 registro" : `${internalVisibleRecords.length} registros`} de turma interna do recorte atual (filtros aplicados). Chamada externa não muda aqui. Confira o recorte antes de confirmar.`}
        confirmLabel={pendingBulkStatus === "present" ? "Marcar presentes" : "Marcar ausentes"}
        busy={batchSaving !== null}
        onCancel={() => { if (!batchSaving) setPendingBulkStatus(null); }}
        onConfirm={() => { if (pendingBulkStatus) { const status = pendingBulkStatus; setPendingBulkStatus(null); void handleBulkStatus(status); } }}
      />
      <ConfirmDialog
        open={pendingDelete !== null}
        title="Excluir este registro de presença?"
        description={pendingDelete ? `${pendingDelete.studentName || pendingDelete.studentEmail || "Aluno"} · ${pendingDelete.sessionTitle}. O registro sai da chamada.` : ""}
        confirmLabel="Excluir registro"
        busy={savingId !== null}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { const target = pendingDelete; setPendingDelete(null); if (target) void deleteRecord(target); }}
      />
    </div>
  );
}

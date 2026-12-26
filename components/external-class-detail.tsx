"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, CalendarCheck, FileText, Loader2, RefreshCw, Save, Users } from "lucide-react";
import { ExternalAcademicEditor, ExternalStudentCreateForm } from "@/components/external-academic-editor";
import { studentStatusMeta } from "@/lib/status-labels";
import { attendanceRuleLabel, countAttendanceStatuses, type ExcusedAttendancePolicy } from "@/lib/attendance-rule";
import { toast } from "sonner";
import { LifecycleActions } from "@/components/lifecycle-actions";

type Student = { id: number; name: string; email?: string | null; status?: string | null; lastSignedIn?: string | null };
type AttendanceEntry = { status: string; justification?: string; note?: string };
type AttendanceRow = { id: number; date: string; attendanceData: string; archived?: boolean; lifecycleEntity?: "external_attendance" | "offer_attendance" | null };
type AttendanceDraft = Record<string, AttendanceEntry>;
type GradeRow = { id: number; studentId: number; assessmentTitle: string; assessmentType?: string | null; assessmentVersion?: string | null; assessmentComponent?: string | null; score: string; maxScore: string; assessmentDate?: string | null; unitNumber?: number | null; feedback?: string | null; archived?: boolean };
type ClassData = { id: number; className: string; excusedAttendancePolicy?: ExcusedAttendancePolicy; institution?: string | null; courseName?: string | null; academicTerm?: string | null; passingAverage?: number | string | null; students?: Student[]; attendance?: AttendanceRow[]; grades?: GradeRow[]; materials?: Array<{ id: number; title?: string | null; description?: string | null; fileUrl?: string | null }>; stats?: { total: number; active: number; completed: number } };
type Tab = "students" | "attendance" | "grades" | "materials";

type AttendanceCell = { studentId: number; status: string };

function parseAttendance(row: AttendanceRow): AttendanceCell[] {
  try {
    const values = JSON.parse(row.attendanceData || "{}");
    return Object.entries(values).map(([studentId, value]) => ({
      studentId: Number(studentId),
      status: typeof value === "string" ? value : String((value as AttendanceEntry).status || "present"),
    }));
  } catch {
    return [];
  }
}

function parseAttendanceDraft(row: AttendanceRow | undefined): AttendanceDraft {
  if (!row) return {};
  try {
    const values = JSON.parse(row.attendanceData || "{}");
    return Object.fromEntries(Object.entries(values).map(([studentId, value]) => [studentId, typeof value === "string" ? { status: value } : value as AttendanceEntry])) as AttendanceDraft;
  } catch { return {}; }
}

export function ExternalClassDetail({ id }: { id: string }) {
  const [data, setData] = useState<ClassData | null>(null);
  const [tab, setTab] = useState<Tab>("grades");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attendanceDate, setAttendanceDate] = useState("");
  const [attendanceDraft, setAttendanceDraft] = useState<AttendanceDraft>({});
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [editingGrade, setEditingGrade] = useState<GradeRow | null>(null);
  const [gradeDraft, setGradeDraft] = useState({ title: "", score: "" });
  const [savingGrade, setSavingGrade] = useState(false);
  const [showStudentForm, setShowStudentForm] = useState(false);

  const load = async (showLoading = true) => { if (showLoading) setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/professor/external-classes?classId=${encodeURIComponent(id)}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível carregar a turma.");
      const found = (payload.classes || []).find((item: ClassData) => item.id === Number(id));
      if (!found) throw new Error("Turma não encontrada ou sem permissão de acesso.");
      setData(found);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar a turma.");
    } finally {
      setLoading(false);
    }
  };

  // A turma é recarregada quando o identificador muda ou após um lançamento salvo.
  // eslint-disable-next-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [id]);

  const students = useMemo(() => data?.students || [], [data]);
  const grades = useMemo(() => data?.grades || [], [data]);
  const attendance = useMemo(() => data?.attendance || [], [data]);
  const attendanceSummary = useMemo(() => {
    // Chamada arquivada sai do resumo; o restante segue a regra única
    // com a política da turma: justificada neutra sai do denominador
    // (presente + justificada neutra = 100%, nunca 50%).
    const activeAttendance = attendance.filter((row) => !row.archived);
    const cells = activeAttendance.flatMap(parseAttendance);
    const rates = countAttendanceStatuses(cells.map((cell) => cell.status), data?.excusedAttendancePolicy);
    return {
      records: activeAttendance.length,
      present: rates.present + rates.late,
      total: rates.total,
      countedTotal: rates.countedTotal,
      rate: rates.attendancePercent === null ? null : Math.round(rates.attendancePercent),
      ruleLabel: attendanceRuleLabel(rates.excusedPolicy),
    };
  }, [attendance, data?.excusedAttendancePolicy]);
  const gradesByStudent = useMemo(() => {
    const grouped = new Map<number, GradeRow[]>();
    for (const student of students) grouped.set(student.id, []);
    for (const grade of grades) {
      const studentId = Number(grade.studentId);
      const records = grouped.get(studentId);
      if (records) records.push(grade);
    }
    return grouped;
  }, [students, grades]);
  const gradeStudents = useMemo(() => {
    const knownIds = new Set(students.map((student) => student.id));
    const unmatched = grades.filter((grade) => !knownIds.has(Number(grade.studentId))).map((grade) => ({ id: Number(grade.studentId), name: `Aluno ${grade.studentId}`, email: null, status: "legacy" }));
    return [...students, ...unmatched.filter((student, index, rows) => rows.findIndex((candidate) => candidate.id === student.id) === index)];
  }, [students, grades]);
  const passingAverage = data?.passingAverage == null || !Number.isFinite(Number(data.passingAverage)) ? null : Number(data.passingAverage);
  const institutionLabel = data?.institution?.trim() || "Turma externa";
  const gradesLabel = `Notas · ${institutionLabel}`;
  const gradePerformance = (grade: GradeRow) => {
    const score = Number(grade.score);
    const maxScore = Number(grade.maxScore);
    const normalized = maxScore > 0 ? (score / maxScore) * 10 : score;
    if (passingAverage !== null && normalized < passingAverage - 0.3) return { label: "Abaixo da média", card: "border-primary/25 bg-primary/5 dark:border-primary/25 dark:bg-brand-950/20", score: "text-primary dark:text-brand-300", badge: "border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300 dark:bg-brand-950/50 dark:text-brand-300" };
    if (passingAverage !== null && normalized <= passingAverage + 0.3) return { label: "Na média", card: "border-warn-200 bg-warn-50/70 dark:border-warn-950/50 dark:bg-warn-950/20", score: "text-warn-700 dark:text-warn-300", badge: "bg-warn-100 text-warn-800 dark:bg-warn-950/50 dark:text-warn-300" };
    return { label: "Acima da média", card: "border-success-200 bg-success-50/70 dark:border-success-950/50 dark:bg-success-950/20", score: "text-success-700 dark:text-success-300", badge: "bg-success-100 text-success-800 dark:bg-success-950/50 dark:text-success-300" };
  };
  const gradeComponentLabel = (component?: string | null) => ({
    grammar: "Grammar",
    reading: "Reading",
    writing: "Writing",
    listening: "Listening",
    speaking: "Speaking",
    presentation: "Apresentação",
    total: "Total da prova",
  }[component || ""] || component || "Avaliação");
  const editGrade = (grade: GradeRow) => { setEditingGrade(grade); setGradeDraft({ title: grade.assessmentTitle, score: grade.score }); };
  const cancelGradeEdit = () => { setEditingGrade(null); setGradeDraft({ title: "", score: "" }); };
  const saveGradeEdit = async () => {
    if (!editingGrade || savingGrade) return;
    const score = Number(gradeDraft.score.replace(",", "."));
    const maxScore = Number(editingGrade.maxScore);
    if (!gradeDraft.title.trim()) { toast.error("Informe o título da nota."); return; }
    if (!Number.isFinite(score) || score < 0 || (Number.isFinite(maxScore) && maxScore > 0 && score > maxScore)) { toast.error(`Informe uma nota entre 0 e ${editingGrade.maxScore}.`); return; }
    setSavingGrade(true);
    try {
    const response = await fetch("/api/professor/external-classes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "updateGrade", gradeId: editingGrade.id, assessmentTitle: gradeDraft.title, score: String(Number(gradeDraft.score.replace(",", "."))), maxScore: editingGrade.maxScore, assessmentType: editingGrade.assessmentType, assessmentVersion: editingGrade.assessmentVersion, assessmentComponent: editingGrade.assessmentComponent, assessmentDate: editingGrade.assessmentDate, unitNumber: editingGrade.unitNumber, feedback: editingGrade.feedback, classId: Number(id) }) });
    if (!response.ok) { const payload = await response.json(); toast.error(payload.error || "Não foi possível atualizar a nota."); return; }
    cancelGradeEdit(); await load(false);
    } finally { setSavingGrade(false); }
  };
  const openAttendanceEditor = (row?: AttendanceRow) => {
    setAttendanceDate(row?.date || new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10));
    const parsed = parseAttendanceDraft(row);
    setAttendanceDraft(Object.fromEntries(students.map((student) => [String(student.id), { ...(parsed[String(student.id)] || {}), status: parsed[String(student.id)]?.status || "present" }])) as AttendanceDraft);
    setTab("attendance");
  };
  const updateAttendanceEntry = (studentId: number, field: keyof AttendanceEntry, value: string) => {
    setAttendanceDraft((current) => ({ ...current, [String(studentId)]: { ...current[String(studentId)], status: current[String(studentId)]?.status || "present", [field]: value } }));
  };
  const cancelAttendanceEditor = () => {
    setAttendanceDraft({});
    setAttendanceDate("");
  };
  const saveAttendanceTable = async () => {
    if (!attendanceDate) return;
    setSavingAttendance(true);
    try {
      const response = await fetch("/api/professor/external-classes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "saveAttendance", classId: Number(id), date: attendanceDate, attendanceData: attendanceDraft }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível salvar a frequência.");
      await load(false);
      setAttendanceDraft({});
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : "Não foi possível salvar a frequência."); }
    finally { setSavingAttendance(false); }
  };

  if (loading) return <section className="rounded-2xl border border-border bg-white dark:border-border dark:bg-card p-10 text-center text-base text-muted-foreground dark:text-muted-foreground"><Loader2 className="mx-auto mb-3 animate-spin" aria-label="Carregando dados da turma" />Carregando dados da turma...</section>;
  if (error || !data) return <section className="rounded-2xl border border-primary/25 bg-primary/5 p-6 text-base font-semibold text-primary" role="alert">{error || "Turma não encontrada."}<button onClick={() => void load()} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-3 py-2 text-base font-bold sm:ml-3 sm:mt-0"><RefreshCw size={14} aria-hidden="true" /> Tentar novamente</button></section>;

  const tabs: Array<{ id: Tab; label: string; count: number; icon: typeof Users }> = [
    { id: "students", label: "Alunos", count: students.length, icon: Users },
    { id: "attendance", label: "Frequência", count: attendanceSummary.records, icon: CalendarCheck },
    { id: "grades", label: gradesLabel, count: grades.length, icon: FileText },
    { id: "materials", label: "Materiais", count: data.materials?.length || 0, icon: BookOpen },
  ];

  return <section className="space-y-5">
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-white dark:border-border dark:bg-card p-5 sm:flex-row sm:items-start sm:justify-between">
      <div><Link href="/professor/turmas-externas" className="mb-3 inline-flex min-h-11 items-center gap-2 text-base font-bold text-muted-foreground dark:text-muted-foreground hover:text-primary"><ArrowLeft size={14} aria-hidden="true" /> Voltar para turmas</Link><p className="text-base font-black uppercase tracking-[0.18em] text-primary">{data.institution || "Turma externa"}</p><h2 className="mt-1 break-words text-2xl font-black">{data.className}</h2><p className="mt-1 text-base text-muted-foreground dark:text-muted-foreground">{data.courseName || "Curso não informado"} · {data.academicTerm || "Período não informado"}</p></div>
      <button onClick={() => void load()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border px-3 text-base font-bold hover:bg-muted"><RefreshCw size={15} /> Atualizar</button>
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{[["Alunos", students.length], ["Ativos", data.stats?.active || 0], ["Aulas lançadas", attendanceSummary.records], ["Frequência", attendanceSummary.rate === null ? "—" : `${attendanceSummary.rate}%`], [gradesLabel, grades.length]].map(([label, value]) => <div key={String(label)} className="rounded-2xl border border-border bg-white dark:border-border dark:bg-card p-4"><p className="text-base font-bold uppercase tracking-wide text-muted-foreground dark:text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-black">{value}</p></div>)}</div>
    <div className="rounded-2xl border border-border bg-white p-4 dark:border-border dark:bg-card"><button type="button" aria-expanded={showStudentForm} onClick={() => setShowStudentForm((current) => !current)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 py-2 text-base font-bold hover:bg-muted"><Users size={16} aria-hidden="true" /> {showStudentForm ? "Fechar cadastro de aluno" : "Cadastrar novo aluno"}</button>{showStudentForm && <div className="mt-4"><ExternalStudentCreateForm classId={data.id} onSaved={() => { setShowStudentForm(false); void load(); }} /></div>}</div>
    <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-border dark:bg-card"><div className="flex overflow-x-auto border-b border-border" role="tablist" aria-label="Seções da turma externa">{tabs.map(({ id: tabId, label, count, icon: Icon }) => <button key={tabId} type="button" role="tab" aria-selected={tab === tabId} onClick={() => setTab(tabId)} className={`flex min-h-11 min-w-fit items-center gap-2 border-b-2 px-4 py-3 text-base font-bold ${tab === tabId ? "border-primary text-primary" : "border-transparent text-muted-foreground dark:text-muted-foreground hover:bg-muted"}`}><Icon size={16} /> {label} <span className="rounded-full bg-muted px-2 py-0.5 text-base">{count}</span></button>)}</div>
      <div className="p-5">
        {tab === "students" && <div className="divide-y divide-border">{students.length === 0 && <p className="rounded-xl border border-dashed border-border p-8 text-center text-base text-muted-foreground dark:text-muted-foreground">Nenhum aluno cadastrado nesta turma. Use o cadastro de aluno acima.</p>}{students.map((student) => <div key={student.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="break-words font-bold">{student.name}</p><p className="break-all text-base text-muted-foreground dark:text-muted-foreground">{student.email || "Sem e-mail"}</p></div><span className={`rounded-full px-2.5 py-1 text-base font-bold ${studentStatusMeta(student.status).className}`}>{studentStatusMeta(student.status).label}</span></div>)}</div>}
        {tab === "attendance" && <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-primary/15 bg-primary/5 p-4">
            <div><p className="text-base font-black text-primary">Lançamento em lote</p><p className="text-base text-muted-foreground dark:text-muted-foreground">Edite presença, justificativa e anotação de todos os alunos de uma vez. {attendanceSummary.ruleLabel}</p></div>
            <button type="button" onClick={() => openAttendanceEditor()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-3 py-2 text-base font-bold text-white hover:bg-primary/90"><CalendarCheck size={15} aria-hidden="true" /> Nova chamada</button>
          </div>
          {attendanceDraft && Object.keys(attendanceDraft).length > 0 && <div className="overflow-hidden rounded-xl border border-border"><div className="flex flex-wrap items-end gap-3 border-b border-border bg-muted dark:bg-background p-4"><label className="text-base font-bold uppercase tracking-wide text-muted-foreground dark:text-muted-foreground">Data<input type="date" value={attendanceDate} onChange={(event) => setAttendanceDate(event.target.value)} className="mt-1 block min-h-11 rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-background px-3 py-2 text-base" /></label><div className="flex gap-2"><button type="button" disabled={savingAttendance} onClick={() => void saveAttendanceTable()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 py-2 text-base font-bold text-white disabled:opacity-60"><Save size={15} /> {savingAttendance ? "Salvando..." : "Salvar chamada"}</button><button type="button" disabled={savingAttendance} onClick={cancelAttendanceEditor} className="min-h-11 rounded-lg border border-border px-4 py-2 text-base font-bold hover:bg-background disabled:opacity-60">Cancelar edição</button></div></div><p className="px-4 pb-2 pt-3 text-base font-semibold text-muted-foreground md:hidden">Role para o lado para ver todas as colunas →</p><div className="overflow-x-auto" tabIndex={0} aria-label="Tabela de chamada com rolagem horizontal"><table className="min-w-[760px] w-full text-left text-base"><caption className="sr-only">Chamada: status, justificativa e anotação por aluno</caption><thead className="bg-muted/30 text-base uppercase tracking-wide text-muted-foreground dark:text-muted-foreground"><tr><th scope="col" className="p-3">Aluno</th><th scope="col" className="p-3">Status</th><th scope="col" className="p-3">Justificativa</th><th scope="col" className="p-3">Anotação</th></tr></thead><tbody className="divide-y divide-border">{students.map((student) => { const entry = attendanceDraft[String(student.id)] || { status: "present" }; return <tr key={student.id}><td className="p-3 font-bold">{student.name}</td><td className="p-3"><select aria-label={`Status de ${student.name}`} value={entry.status} onChange={(event) => updateAttendanceEntry(student.id, "status", event.target.value)} className="min-h-11 rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-background px-2 py-2 text-base"><option value="present">Presente</option><option value="absent">Ausente</option><option value="late">Atrasado</option><option value="excused">Justificado</option></select></td><td className="p-3"><input aria-label={`Justificativa de ${student.name}`} value={entry.justification || ""} onChange={(event) => updateAttendanceEntry(student.id, "justification", event.target.value)} placeholder="Motivo / documento" className="min-h-11 w-full min-w-44 rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-background px-3 py-2 text-base" /></td><td className="p-3"><input aria-label={`Anotação de ${student.name}`} value={entry.note || ""} onChange={(event) => updateAttendanceEntry(student.id, "note", event.target.value)} placeholder="Observação" className="min-h-11 w-full min-w-44 rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-background px-3 py-2 text-base" /></td></tr>; })}</tbody></table></div></div>}
          <div className="space-y-3">{attendance.length ? attendance.map((row) => { const cells = parseAttendance(row); const absences = cells.filter((cell) => cell.status === "absent").length; return <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4"><div><p className="font-bold">{new Date(`${row.date}T12:00:00`).toLocaleDateString("pt-BR")}</p><p className="text-base text-muted-foreground dark:text-muted-foreground">{cells.length} registros lançados</p></div><div className="flex items-center gap-2"><span className={`rounded-full px-3 py-1 text-base font-bold ${absences ? "border border-border bg-muted text-warn-700 dark:border-border dark:bg-card dark:text-warn-300" : "border border-border bg-muted text-success-700 dark:border-border dark:bg-card dark:text-success-300"}`}>{absences} ausência(s)</span><button type="button" onClick={() => openAttendanceEditor(row)} className="inline-flex min-h-11 items-center rounded-full border border-border px-3 py-2 text-base font-bold hover:bg-muted">Editar tabela</button>{row.lifecycleEntity && <LifecycleActions entity={row.lifecycleEntity} id={row.id} label="Chamada" archived={row.archived} onChanged={() => load(false)} />}{row.archived && <span className="rounded-full bg-warn-50 px-3 py-1 text-base font-bold text-warn-700">Arquivada</span>}</div></div>; }) : <p className="rounded-xl border border-dashed border-border p-8 text-center text-base text-muted-foreground dark:text-muted-foreground">Nenhuma chamada cadastrada.</p>}</div>
        </div>}
        {tab === "grades" && <div className="space-y-5"><div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/30 p-3 text-base font-bold"><span>Média mínima: {passingAverage === null ? "não informada" : passingAverage.toFixed(1).replace(".", ",")}</span><span className="rounded-full bg-primary/10 px-2.5 py-1 text-primary dark:bg-brand-950/50 dark:text-brand-300">Abaixo da média</span><span className="rounded-full bg-warn-100 px-2.5 py-1 text-warn-800 dark:bg-warn-950/50 dark:text-warn-300">Na média (±0,3)</span><span className="rounded-full bg-success-100 px-2.5 py-1 text-success-800 dark:bg-success-950/50 dark:text-success-300">Acima da média</span></div>{grades.length ? gradeStudents.map((student) => { const records = gradesByStudent.get(student.id) || []; if (!records.length) return null; return <div key={student.id} className="rounded-xl border border-border p-4"><div className="mb-3 flex items-center justify-between gap-3"><div><p className="break-words font-black">{student.name}</p><p className="text-base text-muted-foreground dark:text-muted-foreground">{records.length} lançamento(s)</p></div><span className="rounded-full bg-brand-50 px-3 py-1 text-base font-bold text-brand-700">{institutionLabel}</span></div><div className="grid gap-2 sm:grid-cols-2">{records.map((grade) => <div key={grade.id} className={`rounded-lg border p-3 ${gradePerformance(grade).card}`}><div className="flex flex-wrap items-center justify-between gap-3"><p className="break-words text-base font-bold">{grade.assessmentTitle}</p><div className="flex items-center gap-2"><span className={`rounded-full px-2 py-0.5 text-base font-black ${gradePerformance(grade).badge}`}>{gradePerformance(grade).label}</span><p className={`text-base font-black ${gradePerformance(grade).score}`}>{grade.score}/{grade.maxScore}</p></div></div><p className="mt-1 text-base text-muted-foreground dark:text-muted-foreground">{gradeComponentLabel(grade.assessmentComponent)}{grade.assessmentVersion ? ` · Versão ${grade.assessmentVersion}` : ""}{grade.unitNumber ? ` · Unidade ${grade.unitNumber}` : ""}{grade.assessmentDate ? ` · ${new Date(`${grade.assessmentDate}T12:00:00`).toLocaleDateString("pt-BR")}` : ""}</p>{editingGrade?.id === grade.id ? <div className="mt-3 grid gap-2 sm:grid-cols-2"><input value={gradeDraft.title} onChange={(event) => setGradeDraft((current) => ({ ...current, title: event.target.value }))} className="min-h-11 rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-background px-3 py-2 text-base" aria-label="Título da nota" /><input value={gradeDraft.score} onChange={(event) => setGradeDraft((current) => ({ ...current, score: event.target.value }))} className="min-h-11 rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-background px-3 py-2 text-base" aria-label="Nota" inputMode="decimal" /><div className="flex gap-2 sm:col-span-2"><button type="button" disabled={savingGrade} onClick={() => void saveGradeEdit()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-3 py-2 text-base font-bold text-white disabled:opacity-60">{savingGrade && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}{savingGrade ? "Salvando..." : "Salvar alteração"}</button><button type="button" onClick={cancelGradeEdit} className="min-h-11 rounded-lg border border-border px-3 py-2 text-base font-bold hover:bg-background">Cancelar / reverter</button></div></div>  : <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => editGrade(grade)} className="inline-flex min-h-11 items-center rounded-full border border-border px-3 py-2 text-base font-bold hover:bg-background">Editar nota</button><LifecycleActions entity="grade" id={grade.id} label="Nota" archived={grade.archived} onChanged={() => load(false)} />{grade.archived && <span className="inline-flex min-h-11 items-center rounded-full bg-warn-50 px-3 py-1 text-base font-bold text-warn-700">Arquivada</span>}</div>}</div>)}</div></div>; }) : <p className="rounded-xl border border-dashed border-border p-8 text-center text-base text-muted-foreground dark:text-muted-foreground">Nenhuma nota encontrada para esta turma.</p>}<ExternalAcademicEditor classId={data.id} students={students} onSaved={() => void load()} /></div>}
        {tab === "materials" && <div className="space-y-3">{data.materials?.length ? data.materials.map((material) => <div key={material.id} className="rounded-xl border border-border p-4"><p className="break-words font-bold">{material.title}</p><p className="break-words text-base text-muted-foreground dark:text-muted-foreground">{material.description || "Material da turma"}</p>{material.fileUrl ? <a href={material.fileUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 py-2 text-base font-bold text-white hover:bg-primary/90"><BookOpen size={15} aria-hidden="true" /> Abrir material</a> : <p className="mt-3 text-base font-semibold text-muted-foreground dark:text-muted-foreground">Sem arquivo vinculado.</p>}</div>) : <p className="rounded-xl border border-dashed border-border p-8 text-center text-base text-muted-foreground dark:text-muted-foreground">Nenhum material cadastrado.</p>}</div>}
      </div>
    </div>
  </section>;
}

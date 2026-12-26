"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, MessageCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  ANDERSON_WHATSAPP_DISPLAY,
  ANDERSON_WHATSAPP_URL,
  ATTENDANCE_STATUS_LABELS,
  attendanceRuleLabel,
  whatsappUrlForPhone,
} from "@/lib/student-record";
import type { StudentRecord } from "@/lib/student-record-server";

const card = "rounded-lg border border-border bg-white p-5 shadow-sm dark:border-border dark:bg-card sm:p-6";
const input =
  "min-h-11 w-full rounded-lg border border-border bg-white px-3 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-border dark:bg-background dark:text-foreground";
const statusLabels: Record<string, string> = { pending: "solicitação pendente", approved: "aprovado", rejected: "recusado", active: "ativo", completed: "concluído", inactive: "inativo", cancelled: "cancelado", submitted: "entregue", in_progress: "em andamento", reviewed: "corrigido" };
const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-4 text-base font-bold text-white shadow-[3px_3px_0_rgba(11,31,58,0.22)] transition-colors hover:bg-[#8F0E15] active:bg-[#7F1D1D] disabled:cursor-not-allowed disabled:opacity-60";
const ghostButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] bg-transparent px-4 text-base font-semibold text-[#0B1F3A] transition-colors hover:bg-[#0B1F3A] hover:text-white active:bg-[#12325E] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]";

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("pt-BR");
}

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("pt-BR");
}

export default function FichaUnicaAlunoPage() {
  const searchParams = useSearchParams();
  const key = searchParams.get("key") ?? "";
  const [record, setRecord] = useState<StudentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [classMessages, setClassMessages] = useState<Record<string, string>>({});
  const [attendanceForms, setAttendanceForms] = useState<Record<string, { date: string; status: string }>>({});
  const [gradeForms, setGradeForms] = useState<Record<string, { title: string; score: string; maxScore: string; feedback: string }>>({});
  const [noteForms, setNoteForms] = useState<Record<string, string>>({});
  const [taskFeedback, setTaskFeedback] = useState<Record<number, { feedback: string; score: string }>>({});
  const [speakingFeedback, setSpeakingFeedback] = useState<Record<number, string>>({});
  const [pixForms, setPixForms] = useState<Record<string, { amount: string; paidAt: string; note: string }>>({});

  const load = useCallback(async (showLoading = true) => {
    if (!key) {
      setError("Abra a ficha a partir da lista de alunos.");
      setLoading(false);
      return;
    }
    if (showLoading) setLoading(true);
    try {
      const response = await fetch(`/api/professor/student-record?key=${encodeURIComponent(key)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao carregar a ficha");
      setRecord(data.record);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar a ficha");
    } finally {
      setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const act = async (busyKey: string, payload: Record<string, unknown>) => {
    setBusy(busyKey);
    try {
      const response = await fetch("/api/professor/student-record", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha na ação");
      toast.success(data.detail || "Registrado na ficha.");
      await load(false);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha na ação");
      return false;
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-muted/60 px-4 py-8 text-base text-foreground dark:bg-background dark:text-foreground">
        <p className="mx-auto flex max-w-5xl items-center gap-2 text-base" role="status" aria-busy="true">
          <Loader2 className="animate-spin" size={20} aria-hidden="true" /> Carregando ficha única do aluno…
        </p>
      </main>
    );
  }

  if (error || !record) {
    return (
      <main className="min-h-screen bg-muted/60 px-4 py-8 text-base text-foreground dark:bg-background dark:text-foreground">
        <div className="mx-auto max-w-5xl space-y-4">
          <Link href="/professor/alunos/diretorio" className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary hover:underline">
            <ArrowLeft size={18} aria-hidden="true" /> Voltar ao diretório de alunos
          </Link>
          <p role="alert" className="rounded-xl border border-primary/25 bg-white px-4 py-3 text-base font-semibold text-primary dark:bg-card">
            {error || "Ficha não encontrada."}
          </p>
        </div>
      </main>
    );
  }

  const displayName = record.socialName || record.name;
  const studentWhatsapp = whatsappUrlForPhone(record.phone);

  return (
    <main className="min-h-screen bg-muted/60 px-4 py-8 text-base text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/professor/alunos/diretorio" className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary hover:underline">
              <ArrowLeft size={18} aria-hidden="true" /> Diretório de alunos
            </Link>
            <button type="button" onClick={() => void load()} className={ghostButton}>
              <RefreshCw size={18} aria-hidden="true" /> Atualizar ficha
            </button>
          </div>
          <p className="section-kicker mt-2">Ficha única do aluno</p>
          <h1 className="mt-2 text-3xl font-bold break-words">{displayName}</h1>
          <p className="mt-2 text-base text-muted-foreground dark:text-muted-foreground">
            Uma ficha só, mesmo com o aluno em vários cursos e turmas: solicitação, matrículas, presença,
            notas, tarefas, speaking, certificados, pagamento e histórico ficam nesta página.
          </p>
          <dl className="mt-4 grid gap-3 text-base sm:grid-cols-2 lg:grid-cols-3">
            <div className="min-w-0"><dt className="font-bold">E-mail</dt><dd className="break-all">{record.email || "Sem conta/e-mail vinculado"}</dd></div>
            <div><dt className="font-bold">Telefone</dt><dd>{record.phone || "Não registrado"}</dd></div>
            <div><dt className="font-bold">Matrícula/registro</dt><dd>{record.studentIdNumber || "Não registrado"}</dd></div>
            <div><dt className="font-bold">Solicitação/conta</dt><dd>{record.approvalStatus ? `Status: ${statusLabels[record.approvalStatus] ?? record.approvalStatus}` : "Aluno externo sem conta"}</dd></div>
            <div><dt className="font-bold">Última atividade</dt><dd>{formatDateTime(record.lastActivityAt)}</dd></div>
            <div><dt className="font-bold">Certificado pendente</dt><dd>{record.certificatePending ? "Sim — conclusão sem certificado emitido" : "Não"}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {studentWhatsapp && (
              <a href={studentWhatsapp} target="_blank" rel="noreferrer" className={ghostButton}>
                <MessageCircle size={18} aria-hidden="true" /> WhatsApp do aluno
              </a>
            )}
            <a href={ANDERSON_WHATSAPP_URL} target="_blank" rel="noreferrer" className={ghostButton}>
              <MessageCircle size={18} aria-hidden="true" /> WhatsApp do Anderson: {ANDERSON_WHATSAPP_DISPLAY}
            </a>
            {record.approvalStatus === "pending" && (
              <Link href="/professor/alunos" className={primaryButton}>Revisar solicitação</Link>
            )}
          </div>
        </header>

        <section className={card} aria-labelledby="matriculas">
          <h2 id="matriculas" className="text-2xl font-bold">Matrículas, turmas, presença, notas e pagamento</h2>
          {record.enrollments.length === 0 && (
            <p className="mt-3 text-base text-muted-foreground dark:text-muted-foreground">
              Nenhuma matrícula registrada ainda. A solicitação fica no topo da ficha até a aprovação e a matrícula.
            </p>
          )}
          <div className="mt-4 space-y-6">
            {record.enrollments.map((enrollment) => {
              const enrollmentKey = `${enrollment.source}-${enrollment.offerId ?? enrollment.classId ?? enrollment.courseId}`;
              const attendanceForm = attendanceForms[enrollmentKey] ?? { date: new Date().toISOString().slice(0, 10), status: "present" };
              const gradeForm = gradeForms[enrollmentKey] ?? { title: "", score: "", maxScore: "10", feedback: "" };
              const pixForm = pixForms[enrollmentKey] ?? { amount: "", paidAt: new Date().toISOString().slice(0, 10), note: "" };
              return (
                <article key={enrollmentKey} className="rounded-lg border border-border p-5 dark:border-border">
                  <h3 className="text-xl font-bold break-words">{enrollment.title}</h3>
                  <p className="mt-1 text-base text-muted-foreground dark:text-muted-foreground">
                    {enrollment.context.label}
                    {enrollment.institution ? ` · ${enrollment.institution}` : ""}
                    {enrollment.academicTerm ? ` · ${enrollment.academicTerm}` : ""}
                    {enrollment.classDays || enrollment.classTime
                      ? ` · ${[enrollment.classDays, enrollment.classTime].filter(Boolean).join(" ")}`
                      : ` · ${enrollment.context.scheduleLabel}`}
                    {` · status: ${statusLabels[enrollment.status] ?? enrollment.status}`}
                  </p>
                  <p className="mt-1 text-base">{enrollment.context.managementRules.join(" · ")}</p>

                  <div className="mt-4 grid gap-4 lg:grid-cols-3">
                    <div>
                      <h4 className="text-lg font-bold">Presença</h4>
                      <p className="text-base">
                        {enrollment.attendance.total
                          ? `${enrollment.attendance.present + enrollment.attendance.late} de ${enrollment.attendance.countedTotal} aulas no cálculo (${enrollment.attendance.percent === null ? "sem percentual" : `${enrollment.attendance.percent}%`}) · faltas: ${enrollment.attendance.absent} · atrasos: ${enrollment.attendance.late} · justificadas: ${enrollment.attendance.excused} · ${attendanceRuleLabel(enrollment.attendance.excusedPolicy)}`
                          : "Nenhuma chamada registrada nesta turma."}
                      </p>
                      {enrollment.attendance.entries.length > 0 && (
                        <ul className="mt-2 max-h-40 space-y-1 overflow-auto text-base">
                          {[...enrollment.attendance.entries].reverse().slice(0, 20).map((entry) => (
                            <li key={entry.date}>{formatDate(entry.date)} — {ATTENDANCE_STATUS_LABELS[entry.status]}</li>
                          ))}
                        </ul>
                      )}
                      {(enrollment.offerId || enrollment.classId) && (
                        <form
                          className="mt-3 space-y-2"
                          onSubmit={(event) => {
                            event.preventDefault();
                            void act(`attendance-${enrollmentKey}`, {
                              action: "attendance",
                              key: record.key,
                              offerId: enrollment.offerId,
                              classId: enrollment.classId,
                              date: attendanceForm.date,
                              status: attendanceForm.status,
                            });
                          }}
                        >
                          <label className="block text-base font-semibold">
                            Registrar presença
                            <input
                              type="date"
                              className={`${input} mt-1`}
                              value={attendanceForm.date}
                              onChange={(event) => setAttendanceForms((current) => ({ ...current, [enrollmentKey]: { ...attendanceForm, date: event.target.value } }))}
                              required
                            />
                          </label>
                          <select
                            className={input}
                            value={attendanceForm.status}
                            onChange={(event) => setAttendanceForms((current) => ({ ...current, [enrollmentKey]: { ...attendanceForm, status: event.target.value } }))}
                            aria-label="Status de presença"
                          >
                            <option value="present">Presente</option>
                            <option value="absent">Falta</option>
                            <option value="late">Atrasado</option>
                            <option value="excused">Justificado</option>
                          </select>
                          <button type="submit" className={ghostButton} disabled={busy === `attendance-${enrollmentKey}`}>
                            Salvar presença
                          </button>
                        </form>
                      )}
                    </div>

                    <div>
                      <h4 className="text-lg font-bold">Notas / boletim</h4>
                      {enrollment.externalStudentId ? (
                        <Link
                          href={`/professor/boletim/${enrollment.externalStudentId}${enrollment.offerId || enrollment.courseOfferStudentId ? `?${new URLSearchParams({ ...(enrollment.offerId ? { offerId: String(enrollment.offerId) } : {}), ...(enrollment.courseOfferStudentId ? { courseOfferStudentId: String(enrollment.courseOfferStudentId) } : {}) }).toString()}` : ""}`}
                          className={`${ghostButton} mt-2`}
                        >
                          Abrir boletim completo
                        </Link>
                      ) : null}
                      <p className="text-base">
                        {enrollment.gradesAverage !== null
                          ? `Média das avaliações registradas: ${enrollment.gradesAverage.toLocaleString("pt-BR")} / 10`
                          : "Nenhuma nota registrada. Nenhuma média é inventada."}
                      </p>
                      {enrollment.grades.length > 0 && (
                        <ul className="mt-2 space-y-2 text-base">
                          {enrollment.grades.slice(0, 20).map((grade) => (
                            <li key={grade.id}>
                              <strong>{grade.assessmentTitle}:</strong> {grade.score}/{grade.maxScore}
                              {grade.assessmentDate ? ` · ${formatDate(grade.assessmentDate)}` : ""}
                              {grade.feedback ? <span className="block text-muted-foreground dark:text-muted-foreground">{grade.feedback}</span> : null}
                            </li>
                          ))}
                        </ul>
                      )}
                      <form
                        className="mt-3 space-y-2"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void act(`grade-${enrollmentKey}`, {
                            action: "grade",
                            key: record.key,
                            offerId: enrollment.offerId,
                            classId: enrollment.classId,
                            assessmentTitle: gradeForm.title,
                            score: gradeForm.score,
                            maxScore: gradeForm.maxScore,
                            feedback: gradeForm.feedback,
                          });
                        }}
                      >
                        <label className="block text-base font-semibold">
                          Nova avaliação
                          <input className={`${input} mt-1`} value={gradeForm.title} onChange={(event) => setGradeForms((current) => ({ ...current, [enrollmentKey]: { ...gradeForm, title: event.target.value } }))} placeholder="Ex.: Prova da unidade 1" required />
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <input className={input} value={gradeForm.score} onChange={(event) => setGradeForms((current) => ({ ...current, [enrollmentKey]: { ...gradeForm, score: event.target.value } }))} placeholder="Nota" inputMode="decimal" aria-label="Nota" required />
                          <input className={input} value={gradeForm.maxScore} onChange={(event) => setGradeForms((current) => ({ ...current, [enrollmentKey]: { ...gradeForm, maxScore: event.target.value } }))} placeholder="Máxima" inputMode="decimal" aria-label="Nota máxima" required />
                        </div>
                        <input className={input} value={gradeForm.feedback} onChange={(event) => setGradeForms((current) => ({ ...current, [enrollmentKey]: { ...gradeForm, feedback: event.target.value } }))} placeholder="Feedback (opcional)" aria-label="Feedback da avaliação" />
                        <button type="submit" className={ghostButton} disabled={busy === `grade-${enrollmentKey}`}>
                          Registrar nota
                        </button>
                      </form>
                    </div>

                    <div>
                      <h4 className="text-lg font-bold">Pagamento</h4>
                      <p className="text-base">
                        <strong>{enrollment.payment.statusLabel}</strong>
                        {enrollment.payment.priceLabel ? ` · ${enrollment.payment.priceLabel}` : ""}
                      </p>
                      <p className="mt-1 break-words text-base text-muted-foreground dark:text-muted-foreground">{enrollment.payment.detail}</p>
                      {enrollment.payment.packageRemaining !== null && (
                        <p className="mt-2 text-base font-bold">
                          Saldo do pacote: {enrollment.payment.packageRemaining} de {enrollment.payment.packageTotal} aulas restantes
                        </p>
                      )}
                      {enrollment.manualPayments.length > 0 && (
                        <ul className="mt-2 space-y-1 text-base">
                          {enrollment.manualPayments.map((payment) => (
                            <li key={payment.id}>
                              Pix registrado: {Number(payment.amount).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                              {` em ${formatDate(payment.paidAt)}`}
                              {payment.note ? ` · ${payment.note}` : ""}
                            </li>
                          ))}
                        </ul>
                      )}
                      {enrollment.context.context === "proprio" && enrollment.context.id !== "experimental" && (
                        <form
                          className="mt-3 space-y-2"
                          onSubmit={async (event) => {
                            event.preventDefault();
                            const ok = await act(`pix-${enrollmentKey}`, {
                              action: "manual-payment",
                              key: record.key,
                              offerId: enrollment.offerId,
                              classId: enrollment.classId,
                              courseId: enrollment.courseId,
                              amount: pixForm.amount,
                              paidAt: pixForm.paidAt,
                              note: pixForm.note,
                            });
                            if (ok) setPixForms((current) => ({ ...current, [enrollmentKey]: { amount: "", paidAt: pixForm.paidAt, note: "" } }));
                          }}
                        >
                          <label className="block text-base font-semibold">
                            Registrar Pix recebido
                            <input
                              className={`${input} mt-1`}
                              value={pixForm.amount}
                              onChange={(event) => setPixForms((current) => ({ ...current, [enrollmentKey]: { ...pixForm, amount: event.target.value } }))}
                              placeholder="Valor, ex.: 450,00"
                              inputMode="decimal"
                              required
                            />
                          </label>
                          <input
                            type="date"
                            className={input}
                            value={pixForm.paidAt}
                            onChange={(event) => setPixForms((current) => ({ ...current, [enrollmentKey]: { ...pixForm, paidAt: event.target.value } }))}
                            aria-label="Data do Pix"
                            required
                          />
                          <input
                            className={input}
                            value={pixForm.note}
                            onChange={(event) => setPixForms((current) => ({ ...current, [enrollmentKey]: { ...pixForm, note: event.target.value } }))}
                            placeholder="Observação (opcional)"
                            aria-label="Observação do Pix"
                          />
                          <button type="submit" className={ghostButton} disabled={busy === `pix-${enrollmentKey}`}>
                            Registrar Pix
                          </button>
                        </form>
                      )}
                      <h4 className="mt-4 text-lg font-bold">Certificado de conclusão</h4>
                      <p className="text-base">
                        {enrollment.certificatePending
                          ? "Conclusão registrada sem certificado emitido."
                          : "Sem pendência de certificado nesta matrícula."}
                      </p>
                      <Link href="/professor/certificados" className="mt-1 inline-flex min-h-11 items-center text-base font-semibold text-primary hover:underline">
                        Abrir certificados
                      </Link>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-4 lg:grid-cols-2">
                    <form
                      className="space-y-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void act(`note-${enrollmentKey}`, {
                          action: "note",
                          key: record.key,
                          offerId: enrollment.offerId,
                          classId: enrollment.classId,
                          notes: noteForms[enrollmentKey] ?? enrollment.notes ?? "",
                        });
                      }}
                    >
                      <label className="block text-base font-semibold">
                        Anotação nesta matrícula
                        <textarea
                          className={`${input} mt-1 min-h-24 py-3`}
                          value={noteForms[enrollmentKey] ?? enrollment.notes ?? ""}
                          onChange={(event) => setNoteForms((current) => ({ ...current, [enrollmentKey]: event.target.value }))}
                          placeholder="Anotação interna do professor"
                        />
                      </label>
                      <button type="submit" className={ghostButton} disabled={busy === `note-${enrollmentKey}`}>
                        Salvar anotação
                      </button>
                    </form>

                    {(enrollment.offerId || enrollment.classId) && (
                      <form
                        className="space-y-2"
                        onSubmit={async (event) => {
                          event.preventDefault();
                          const ok = await act(`class-message-${enrollmentKey}`, {
                            action: "class-message",
                            offerId: enrollment.offerId,
                            classId: enrollment.classId,
                            subject: `Mensagem para a turma — ${enrollment.title}`,
                            body: classMessages[enrollmentKey] ?? "",
                          });
                          if (ok) setClassMessages((current) => ({ ...current, [enrollmentKey]: "" }));
                        }}
                      >
                        <label className="block text-base font-semibold">
                          Mensagem interna para esta turma
                          <textarea
                            className={`${input} mt-1 min-h-24 py-3`}
                            value={classMessages[enrollmentKey] ?? ""}
                            onChange={(event) => setClassMessages((current) => ({ ...current, [enrollmentKey]: event.target.value }))}
                            placeholder="Registra mensagem interna para quem tem conta. Não envia e-mail."
                            required
                          />
                        </label>
                        <button type="submit" className={ghostButton} disabled={busy === `class-message-${enrollmentKey}`}>
                          Registrar para a turma
                        </button>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className={card} aria-labelledby="tarefas-speaking">
          <h2 id="tarefas-speaking" className="text-2xl font-bold">Tarefas e speaking</h2>
          <h3 className="mt-4 text-xl font-bold">Correção escrita de tarefa</h3>
          {record.tasks.length === 0 && <p className="mt-2 text-base text-muted-foreground dark:text-muted-foreground">Nenhuma tarefa registrada para este aluno.</p>}
          <div className="mt-3 space-y-4">
            {record.tasks.slice(0, 30).map((task) => {
              const form = taskFeedback[task.progressId] ?? { feedback: task.teacherFeedback ?? "", score: task.score !== null ? String(task.score) : "" };
              return (
                <article key={task.progressId} className="rounded-lg border border-border p-5 dark:border-border">
                  <p className="text-base break-words">
                    <strong>{task.title}</strong> · {statusLabels[task.status] ?? task.status}
                    {task.submittedAt ? ` · entregue em ${formatDateTime(task.submittedAt)}` : " · ainda não entregue"}
                    {task.score !== null ? ` · nota registrada: ${task.score}` : " · sem nota registrada"}
                    {task.hasAudioResponse ? " · com resposta em áudio (ouvir em Progresso e speaking)" : ""}
                  </p>
                  <form
                    className="mt-3 space-y-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void act(`task-${task.progressId}`, {
                        action: "task-feedback",
                        progressId: task.progressId,
                        feedback: form.feedback,
                        score: form.score,
                      });
                    }}
                  >
                    <label className="block text-base font-semibold">
                      Feedback escrito
                      <textarea
                        className={`${input} mt-1 min-h-24 py-3`}
                        value={form.feedback}
                        onChange={(event) => setTaskFeedback((current) => ({ ...current, [task.progressId]: { ...form, feedback: event.target.value } }))}
                        placeholder="Escreva a correção. A nota é opcional e só entra se você digitar."
                        required
                      />
                    </label>
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="text-base font-semibold">
                        Nota (opcional, 0–100)
                        <input
                          className={`${input} mt-1 w-36`}
                          value={form.score}
                          onChange={(event) => setTaskFeedback((current) => ({ ...current, [task.progressId]: { ...form, score: event.target.value } }))}
                          inputMode="decimal"
                          placeholder="Sem nota"
                        />
                      </label>
                      <button type="submit" className={primaryButton} disabled={busy === `task-${task.progressId}`}>
                        Salvar correção
                      </button>
                    </div>
                  </form>
                </article>
              );
            })}
          </div>

          <h3 className="mt-6 text-xl font-bold">Speaking</h3>
          {record.speaking.length === 0 && <p className="mt-2 text-base text-muted-foreground dark:text-muted-foreground">Nenhuma tentativa de speaking registrada.</p>}
          <div className="mt-3 space-y-4">
            {record.speaking.slice(0, 30).map((attempt) => (
              <article key={attempt.attemptId} className="rounded-lg border border-border p-5 dark:border-border">
                <p className="text-base break-words">
                  <strong>{attempt.title}</strong> · tentativa {attempt.attemptNumber} · {formatDateTime(attempt.submittedAt)}
                  {attempt.hasTeacherAudioFeedback ? " · com feedback em áudio do professor" : ""}
                </p>
                {attempt.transcript && <p className="mt-2 break-words text-base text-muted-foreground dark:text-muted-foreground">Transcrição: {attempt.transcript}</p>}
                <form
                  className="mt-3 space-y-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void act(`speaking-${attempt.attemptId}`, {
                      action: "speaking-feedback",
                      attemptId: attempt.attemptId,
                      feedback: speakingFeedback[attempt.attemptId] ?? attempt.teacherFeedback ?? "",
                    });
                  }}
                >
                  <label className="block text-base font-semibold">
                    Feedback escrito do speaking
                    <textarea
                      className={`${input} mt-1 min-h-24 py-3`}
                      value={speakingFeedback[attempt.attemptId] ?? attempt.teacherFeedback ?? ""}
                      onChange={(event) => setSpeakingFeedback((current) => ({ ...current, [attempt.attemptId]: event.target.value }))}
                      placeholder="Feedback em texto, sem nota inventada. Áudio do professor: tela de Progresso e speaking."
                      required
                    />
                  </label>
                  <button type="submit" className={primaryButton} disabled={busy === `speaking-${attempt.attemptId}`}>
                    Salvar feedback
                  </button>
                </form>
              </article>
            ))}
          </div>
          <Link href="/professor/progresso-aulas" className="mt-4 inline-flex min-h-11 items-center text-base font-semibold text-primary hover:underline">
            Abrir progresso e speaking (áudios)
          </Link>
        </section>

        <section className={card} aria-labelledby="certificados">
          <h2 id="certificados" className="text-2xl font-bold">Certificados de conclusão</h2>
          {record.certificates.length === 0 ? (
            <p className="mt-2 text-base text-muted-foreground dark:text-muted-foreground">Nenhum certificado emitido registrado nesta ficha.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-base">
              {record.certificates.map((cert) => (
                <li key={cert.id} className="break-words">
                  <strong>{cert.courseTitle || cert.level}</strong> · emitido em {formatDate(cert.issuedAt)}
                  {cert.certificateCode ? ` · código ${cert.certificateCode}` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card} aria-labelledby="comunicacao">
          <h2 id="comunicacao" className="text-2xl font-bold">Comunicação e histórico</h2>
          <form
            className="mt-4 space-y-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const ok = await act("message", {
                action: "message",
                key: record.key,
                subject: "Mensagem do professor",
                body: message,
              });
              if (ok) setMessage("");
            }}
          >
            <label className="block text-base font-semibold">
              Mensagem interna para o aluno
              <textarea
                className={`${input} mt-1 min-h-24 py-3`}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={
                  record.userId
                    ? "Fica registrada na ficha e na caixa de mensagens do aluno. Não envia e-mail."
                    : "Este aluno não tem conta: use o link de WhatsApp no topo da ficha."
                }
                required
              />
            </label>
            <button type="submit" className={primaryButton} disabled={busy === "message" || !record.userId}>
              Registrar mensagem interna
            </button>
          </form>

          {record.messages.length > 0 && (
            <div className="mt-5 space-y-3">
              <h3 className="text-xl font-bold">Mensagens internas</h3>
              {record.messages.slice(0, 20).map((item) => (
                <article key={item.id} className="rounded-lg border border-border p-4 dark:border-border">
                  <p className="break-words text-base">
                    <strong>{item.direction === "sent" ? "Enviada ao aluno" : "Recebida do aluno"}</strong> · {formatDateTime(item.createdAt)} · {item.subject}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-base">{item.body}</p>
                </article>
              ))}
            </div>
          )}

          <h3 className="mt-6 text-xl font-bold">Histórico</h3>
          {record.history.length === 0 ? (
            <p className="mt-2 text-base text-muted-foreground dark:text-muted-foreground">Nenhum evento registrado ainda.</p>
          ) : (
            <ol className="mt-3 space-y-2 text-base">
              {record.history.slice(0, 50).map((event, index) => (
                <li key={`${event.at}-${index}`} className="break-words">
                  <strong>{formatDateTime(event.at)}</strong> — {event.label}
                  {event.detail ? <span className="text-muted-foreground dark:text-muted-foreground"> · {event.detail}</span> : null}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Award, Building2, Calendar, FileText, Loader2, Mail, ShieldAlert, User } from "lucide-react";
import { toast } from "sonner";

interface GradeItem { id: number; assessmentTitle: string; score: string; maxScore: string; feedback: string | null; createdAt: string | Date; }
interface AttendanceItem { date: string; status: string; }
interface EnrollmentItem {
  classId: number | null;
  offerId: number | null;
  courseOfferStudentId: number | null;
  institution: string;
  className: string;
  courseName: string;
  academicTerm: string;
  status: string;
  notes: string | null;
  updatedAt: string | Date;
  maxAbsencePercent: number;
  grades: GradeItem[];
  attendance: AttendanceItem[];
  attendanceSummary: {
    totalSessions: number;
    present: number;
    absent: number;
    late: number;
    attendanceRate: number | null;
    absencePercent?: number;
    excused?: number;
    excusedPolicyLabel?: string;
    isAboveAbsenceLimit?: boolean;
  };
}

interface StudentReport {
  context?: { offerId: number | null; classId: number | null; courseId: number | null };
  studentInfo: {
    id: number;
    courseOfferStudentId: number | null;
    userId: number | null;
    name: string;
    email: string | null;
    studentIdNumber: string | null;
  };
  enrollments: EnrollmentItem[];
}

export default function StudentReportPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const studentId = params?.studentId as string;
  const offerId = searchParams.get("offerId");
  const courseOfferStudentId = searchParams.get("courseOfferStudentId");

  const [report, setReport] = useState<StudentReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!studentId) return;
    const fetchReport = async () => {
      try {
        setLoading(true);
        const query = new URLSearchParams({ studentId });
        if (offerId) query.set("offerId", offerId);
        if (courseOfferStudentId) query.set("courseOfferStudentId", courseOfferStudentId);
        const res = await fetch(`/api/professor/external-student-report?${query.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao carregar boletim.");
        setReport(data.report);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Erro ao carregar boletim.");
        toast.error(err instanceof Error ? err.message : "Erro ao carregar boletim.");
      } finally {
        setLoading(false);
      }
    };
    void fetchReport();
  }, [studentId, offerId, courseOfferStudentId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-muted/60 dark:bg-background flex flex-col items-center justify-center p-6 text-muted-foreground text-base font-semibold gap-3" role="status" aria-busy="true">
        <Loader2 size={24} className="animate-spin text-primary" /> Gerando boletim acadêmico consolidado...
      </div>
    );
  }

  if (errorMsg || !report) {
    return (
      <div className="min-h-screen bg-muted/60 dark:bg-background flex flex-col items-center justify-center p-6 text-center space-y-4">
        <ShieldAlert size={40} className="text-primary mx-auto" />
        <h1 className="text-lg font-bold text-foreground dark:text-foreground">Não foi possível carregar o boletim</h1>
        <p className="break-words text-base text-muted-foreground max-w-md">{errorMsg || "Aluno não encontrado ou sem permissão de acesso."}</p>
        <Link
          href="/professor/turmas-externas"
          className="inline-flex min-h-11 items-center justify-center px-4 py-2 rounded-lg bg-primary text-white text-base font-bold hover:bg-[#8F0E15] transition"
        >
          Voltar para Turmas Externas
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/60 py-2 text-foreground px-4 dark:bg-background dark:text-foreground sm:p-4 md:p-10 font-sans print:bg-white print:text-black">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Cabeçalho de Navegação */}
        <header className="flex flex-col items-stretch gap-3 border-b border-border pb-5 print:hidden dark:border-border sm:flex-row sm:items-center sm:justify-between sm:pb-6">
          <Link
            href="/professor/turmas-externas"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-bold text-foreground shadow-xs transition hover:bg-muted dark:border-border dark:bg-card dark:text-muted-foreground sm:w-auto"
          >
            <ArrowLeft size={16} /> Voltar para Gestão de Turmas
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#8F0E15] sm:w-auto"
          >
            <FileText size={16} /> Imprimir / Salvar PDF
          </button>
        </header>

        {/* Cartão de Identificação do Aluno */}
        <section className="space-y-4 rounded-lg border border-border bg-white p-4 shadow-sm dark:border-border dark:bg-card sm:p-8">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <span className="inline-block break-words text-base font-black uppercase tracking-wider px-2.5 py-1 rounded-lg bg-primary/10 dark:bg-brand-950/60 text-primary dark:text-brand-300">
                Boletim Acadêmico Consolidado
              </span>
              <h1 className="mt-1 break-words text-2xl font-black text-foreground dark:text-foreground">{report.studentInfo.name}</h1>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-lg font-bold text-primary">
              <User size={24} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border dark:border-border text-xs">
            <div className="flex min-w-0 items-center gap-2 text-muted-foreground dark:text-muted-foreground">
              <Mail size={14} className="text-primary" />
              <span className="min-w-0 break-all">E-mail: <strong className="text-foreground dark:text-foreground">{report.studentInfo.email || "Não informado"}</strong></span>
            </div>
            <div className="flex min-w-0 items-center gap-2 text-muted-foreground dark:text-muted-foreground">
              <Award size={14} className="text-primary" />
              <span>Matrícula / ID: <strong className="text-foreground dark:text-foreground">{report.studentInfo.studentIdNumber || "Não informada"}</strong></span>
            </div>
            <div className="flex min-w-0 items-center gap-2 text-muted-foreground dark:text-muted-foreground">
              <Building2 size={14} className="text-primary" />
              <span>Oferta: <strong className="text-foreground dark:text-foreground">{report.context?.offerId ? `#${report.context.offerId}` : "Sem oferta registrada"}</strong> · Matrícula acadêmica: <strong className="text-foreground dark:text-foreground">{report.studentInfo.courseOfferStudentId ?? "Sem matrícula registrada"}</strong></span>
            </div>
          </div>
        </section>

        {/* Histórico de Matrículas e Cursos Externos */}
        <section className="space-y-4">
          <h2 className="text-sm font-black uppercase tracking-wider text-muted-foreground dark:text-muted-foreground flex items-center gap-2">
            <Building2 size={16} className="text-primary" /> Matrículas e Cursos Externos ({report.enrollments.length})
          </h2>

          {report.enrollments.length === 0 ? (
            <div className="rounded-lg border border-border dark:border-border bg-white dark:bg-card p-8 text-center text-xs text-muted-foreground">
              Nenhuma matrícula vinculada encontrada para este aluno.
            </div>
          ) : (
            <div className="space-y-4">
              {report.enrollments.map((enrol, idx) => (
                <article key={idx} className="space-y-4 rounded-lg border border-border bg-white p-4 shadow-sm dark:border-border dark:bg-card sm:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-muted dark:bg-muted text-foreground dark:text-muted-foreground">
                          {enrol.institution}
                        </span>
                        <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                          <Calendar size={12} /> Período: {enrol.academicTerm}
                        </span>
                      </div>
                      <h3 className="break-words text-base font-black text-foreground dark:text-foreground">{enrol.courseName}</h3>
                      <p className="break-words text-base font-semibold text-primary dark:text-brand-300">Turma: {enrol.className}</p>
                    </div>
                    <div>
                      <span className={`text-xs font-bold px-3 py-1 rounded-lg ${
                        enrol.status === "completed"
                          ? "bg-brand-50 text-brand-700 dark:bg-stone-900/60 dark:text-brand-200"
                          : enrol.status === "inactive"
                          ? "bg-muted text-foreground dark:bg-muted dark:text-muted-foreground"
                          : "bg-success-100 text-success-700 dark:bg-success-950/60 dark:text-success-300"
                      }`}>
                        {enrol.status === "completed" ? "Concluído" : enrol.status === "inactive" ? "Inativo" : "Ativo (Cursando)"}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="rounded-lg border border-border bg-muted/60 p-4 dark:border-border dark:bg-muted/60">
                      <div className="mb-3 flex items-center justify-between"><strong className="text-xs font-black uppercase tracking-wider text-foreground dark:text-foreground">Notas lançadas</strong><span className="text-[10px] text-muted-foreground">{enrol.grades.length} {enrol.grades.length === 1 ? "registro" : "registros"}</span></div>
                      {enrol.grades.length === 0 ? <p className="text-xs text-muted-foreground">Nenhuma nota lançada nesta turma.</p> : <div className="space-y-2">{enrol.grades.map((grade) => <div key={grade.id} className="flex items-start justify-between gap-3 border-b border-border/70 pb-2 text-xs last:border-0 last:pb-0 dark:border-border"><div className="min-w-0 flex-1"><p className="break-words font-bold text-foreground dark:text-foreground">{grade.assessmentTitle}</p>{grade.feedback && <p className="mt-0.5 break-words text-muted-foreground">{grade.feedback}</p>}</div><span className="shrink-0 whitespace-nowrap font-black text-primary">{grade.score} / {grade.maxScore}</span></div>)}</div>}
                    </div>
                    <div className="rounded-lg border border-border bg-muted/60 p-4 dark:border-border dark:bg-muted/60 space-y-3">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><strong className="text-xs font-black uppercase tracking-wider text-foreground dark:text-foreground">Frequência registrada</strong><span className="text-base font-semibold text-muted-foreground">Limite máx. faltas: {enrol.maxAbsencePercent}%{enrol.attendanceSummary.excusedPolicyLabel ? ` · ${enrol.attendanceSummary.excusedPolicyLabel}` : ""}</span></div>
                      {enrol.attendance.length === 0 ? <p className="text-xs text-muted-foreground">Nenhuma presença registrada nesta turma.</p> : (
                        <>
                          <div className="grid grid-cols-1 gap-2 text-center text-[10px] sm:grid-cols-3">
                            <div className="rounded-lg bg-success-50 p-2 text-success-700 dark:bg-success-950/30 dark:text-success-300"><strong className="block text-base">{enrol.attendanceSummary.present}</strong>Presenças</div>
                            <div className="rounded-lg bg-primary/5 p-2 text-primary dark:bg-brand-950/30 dark:text-brand-300"><strong className="block text-base">{enrol.attendanceSummary.absent}</strong>Faltas ({enrol.attendanceSummary.absencePercent ?? 0}%)</div>
                            <div className="rounded-lg bg-warn-50 p-2 text-warn-700 dark:bg-warn-950/30 dark:text-warn-300"><strong className="block text-base">{enrol.attendanceSummary.late}</strong>Atrasos</div>
                          </div>
                          {enrol.attendanceSummary.isAboveAbsenceLimit ? (
                            <div role="alert" className="flex items-center gap-2 p-3 rounded-lg bg-primary/10 dark:bg-brand-950/70 border border-brand-300 dark:border-brand-800 text-brand-800 dark:text-brand-200 text-xs font-bold">
                              <ShieldAlert size={16} className="shrink-0 text-primary dark:text-brand-300" />
                              <span>Alerta: Aluno ultrapassou o limite máximo de faltas ({enrol.attendanceSummary.absencePercent}% &gt; {enrol.maxAbsencePercent}%)! Risco de reprovação por frequência.</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-success-100/60 dark:bg-success-950/40 text-success-800 dark:text-success-300 text-[11px] font-semibold">
                              <span>Frequência dentro do limite regulamentar (&le; {enrol.maxAbsencePercent}% de faltas).</span>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  {enrol.notes && <div className="rounded-lg border border-border bg-muted/60 p-3.5 text-xs text-muted-foreground dark:border-border dark:bg-muted/60 dark:text-muted-foreground"><strong className="mb-0.5 block text-foreground dark:text-foreground">Observações Acadêmicas:</strong>{enrol.notes}</div>}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

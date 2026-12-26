import { redirect } from "next/navigation";
import Link from "next/link";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { externalClassAttendance, externalClassGrades, externalClasses, externalStudents, users } from "@/drizzle/schema";
import { calculateCourseGrade } from "@/lib/course-grading";
import { formatAcademicStatus, getAcademicStatus, normalizeExternalGrade, summarizeStudentAttendance } from "@/lib/external-academic-summary";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { BookOpen, CheckCircle2, LockKeyhole } from "lucide-react";
import { getExcusedAttendancePolicies } from "@/lib/attendance-policy-server";
import { attendanceRuleLabel } from "@/lib/attendance-rule";

export const dynamic = "force-dynamic";

export const metadata = { title: "Suas turmas e notas | Anderson Palafoz" };

export default async function ExternalStudentArea() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) redirect("/login?callbackUrl=/dashboard/aluno-externo");
  if (session.user.mustChangePassword && session.user.role === "user") redirect("/primeiro-acesso");

  let account = null;
  let records: typeof externalStudents.$inferSelect[] = [];
  let classes: typeof externalClasses.$inferSelect[] = [];
  let grades: typeof externalClassGrades.$inferSelect[] = [];
  let attendance: typeof externalClassAttendance.$inferSelect[] = [];
  let classPolicies = new Map<number, "absence" | "neutral">();

  try {
    account = await db.query.users.findFirst({ where: eq(users.email, session.user.email.trim().toLowerCase()) }) || null;
    // Só conta aprovada e não excluída, e só registros vinculados a ela:
    // userId próprio ou, no legado sem vínculo, e-mail igual ao da conta.
    if (account && !account.deletedAt && account.approvalStatus === "approved") {
      const accountEmail = account.email?.trim().toLowerCase();
      records = await db.query.externalStudents.findMany({
        where: accountEmail
          ? or(
              eq(externalStudents.userId, account.id),
              and(isNull(externalStudents.userId), eq(externalStudents.email, accountEmail)),
            )
          : eq(externalStudents.userId, account.id),
      });
      const classIds = [...new Set(records.map((student) => student.externalClassId))];
      if (classIds.length > 0) {
        classes = await db.query.externalClasses.findMany({ where: inArray(externalClasses.id, classIds) });
        grades = await db.query.externalClassGrades.findMany({ where: inArray(externalClassGrades.studentId, records.map((student) => student.id)) });
        attendance = await db.query.externalClassAttendance.findMany({ where: inArray(externalClassAttendance.externalClassId, classIds) });
        classPolicies = await getExcusedAttendancePolicies("externalClass", classIds);
      }
    }
  } catch (error) {
    console.error("[ExternalStudentArea] Erro ao carregar dados:", error);
    // Em caso de falha na consulta, renderizamos um estado vazio amigável em vez de quebrar a página inteira
    return (
      <main className="space-y-8 bg-muted/60 pb-16 text-foreground dark:bg-background dark:text-foreground">
        <header className="dashboard-hero rounded-lg p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="section-kicker">Área do aluno externo</span>
              <h1 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground">Suas turmas e notas</h1>
            </div>
          </div>
        </header>
        <section className="empty-state rounded-lg p-5 sm:p-8 text-center">
          <BookOpen className="mx-auto text-muted-foreground" size={30} aria-hidden="true" />
          <h2 className="mt-4 text-xl font-black text-foreground dark:text-foreground">Não foi possível carregar suas turmas</h2>
          <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground">Ocorreu um erro temporário ao buscar seus dados. Isso não quer dizer que você não tenha turmas vinculadas.</p><Link href="/dashboard/aluno-externo" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Tentar novamente</Link>
        </section>
      </main>
    );
  }

  return <main className="space-y-8 bg-muted/60 pb-16 text-foreground dark:bg-background dark:text-foreground"><header className="rounded-lg border border-border bg-white p-6 shadow-sm dark:border-border dark:bg-card sm:p-8"><div className="flex flex-wrap items-start justify-between gap-4"><div><span className="section-kicker">Área do aluno externo</span><h1 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground">Suas turmas e notas</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground dark:text-muted-foreground">Acompanhe suas turmas, avaliações, médias por unidade, frequência e os critérios necessários para aprovação.</p></div><Link href="/dashboard/perfil" className="inline-flex min-h-11 items-center rounded-lg border-2 border-[#0B1F3A] bg-transparent px-4 py-2.5 text-base font-bold text-[#0B1F3A] transition-colors hover:bg-[#0B1F3A] hover:text-white dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Editar meu perfil</Link><Link href="/dashboard/meus-cursos" className="inline-flex min-h-11 items-center rounded-lg border-2 border-[#0B1F3A] bg-transparent px-4 py-2.5 text-base font-bold text-[#0B1F3A] transition-colors hover:bg-[#0B1F3A] hover:text-white dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Feedbacks e materiais da turma</Link></div></header>{classes.length === 0 ? <section className="empty-state rounded-lg p-5 sm:p-8 text-center"><BookOpen className="mx-auto text-muted-foreground" size={30} aria-hidden="true" /><h2 className="mt-4 text-xl font-black text-foreground dark:text-foreground">Nenhuma turma externa vinculada</h2><p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground">Seu cadastro precisa ter o mesmo e-mail usado no acesso. Procure o professor ou administrador se você esperava encontrar uma turma aqui.</p></section> : <div className="grid gap-5 lg:grid-cols-2">{classes.map((externalClass) => { const studentIds = records.filter((student) => student.externalClassId === externalClass.id).map((student) => student.id); const classGrades = grades.filter((grade) => studentIds.includes(grade.studentId)); const classAttendance = attendance.filter((record) => record.externalClassId === externalClass.id); const result = calculateCourseGrade({ hasUnits: externalClass.hasUnits, unitCount: externalClass.unitCount, gradingScope: externalClass.gradingScope, passingAverage: externalClass.passingAverage, unitPassingAverages: externalClass.unitPassingAverages }, classGrades.map((grade) => ({ score: normalizeExternalGrade(grade.score, grade.maxScore), unit: grade.unitNumber }))); const attendanceSummary = summarizeStudentAttendance(classAttendance, studentIds[0] || 0, externalClass.startDate ? new Date(externalClass.startDate).toISOString().slice(0, 10) : null, externalClass.endDate ? new Date(externalClass.endDate).toISOString().slice(0, 10) : null, classPolicies.get(externalClass.id)); const status = getAcademicStatus(result, attendanceSummary, externalClass.maxAbsencePercent); return <article key={externalClass.id} className="surface-card rounded-lg p-5 sm:p-6"><div className="flex flex-wrap items-start gap-3"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary dark:bg-primary/15 dark:text-brand-300"><BookOpen size={21} /></div><div className="min-w-0 flex-1"><h2 className="text-lg font-black text-foreground dark:text-foreground break-words">{externalClass.courseName}</h2><p className="mt-1 text-xs font-semibold text-muted-foreground dark:text-muted-foreground break-words">{externalClass.className} · mínimo geral {result.passingAverage.toFixed(1)}</p></div><span className={`max-w-full break-words rounded-full px-2.5 py-1 text-center text-[10px] font-black uppercase tracking-wide ${status === "approved" ? "bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300" : status === "failed" ? "bg-primary/5 text-primary dark:bg-primary/15 dark:text-brand-300" : "bg-warn-50 text-warn-700 dark:bg-warn-950/40 dark:text-warn-300"}`}>{formatAcademicStatus(status)}</span></div><div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"><div className="rounded-lg bg-muted/50 p-3"><p className="text-[10px] font-bold uppercase text-muted-foreground dark:text-muted-foreground">Frequência</p><p className="mt-1 text-lg font-black text-foreground dark:text-foreground">{attendanceSummary.attendanceRate === null ? "—" : `${attendanceSummary.attendanceRate}%`}</p><p className="text-[10px] text-muted-foreground dark:text-muted-foreground">{attendanceSummary.totalClasses} chamadas</p></div><div className="rounded-lg bg-muted/50 p-3"><p className="text-[10px] font-bold uppercase text-muted-foreground dark:text-muted-foreground">Presenças</p><p className="mt-1 text-lg font-black text-foreground dark:text-foreground">{attendanceSummary.present + attendanceSummary.late}</p><p className="text-[10px] text-muted-foreground dark:text-muted-foreground">{attendanceSummary.late} atraso(s)</p></div><div className="rounded-lg bg-muted/50 p-3"><p className="text-[10px] font-bold uppercase text-muted-foreground dark:text-muted-foreground">Faltas</p><p className="mt-1 text-lg font-black text-foreground dark:text-foreground">{attendanceSummary.absent}</p><p className="text-[10px] text-muted-foreground dark:text-muted-foreground">limite {externalClass.maxAbsencePercent ?? 25}%</p></div><div className="rounded-lg bg-muted/50 p-3"><p className="text-[10px] font-bold uppercase text-muted-foreground dark:text-muted-foreground">Avaliações</p><p className="mt-1 text-lg font-black text-foreground dark:text-foreground">{classGrades.length}</p><p className="text-[10px] text-muted-foreground dark:text-muted-foreground">{result.average === null ? "sem média" : `média ${result.average.toFixed(1)}`}</p></div></div><div className="mt-6 space-y-4">{result.units.map((unit) => { const average = unit.average; const ratio = average === null ? 0 : Math.min(100, Math.max(0, average / 10 * 100)); const passed = average !== null && average >= unit.passingAverage; return <div key={unit.unit}><div className="mb-1.5 flex flex-wrap justify-between gap-3 text-xs font-bold"><span className="text-foreground dark:text-foreground">Unidade {unit.unit}</span><span className={passed ? "text-success-700 dark:text-success-300" : average === null ? "text-muted-foreground dark:text-muted-foreground" : "text-warn-700 dark:text-warn-300"}>{average === null ? "Aguardando notas" : `${average.toFixed(1)} / 10 · mínimo ${unit.passingAverage.toFixed(1)}`}</span></div><div className="h-3 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`Média da unidade ${unit.unit}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio)} aria-valuetext={average === null ? "Aguardando notas" : `${average.toFixed(1)} de 10`}><div className={`h-full rounded-full transition-all ${passed ? "bg-success-500" : average === null ? "bg-muted dark:bg-muted" : "bg-warn-500"}`} style={{ width: `${ratio}%` }} /></div><p className="mt-1.5 text-[11px] text-muted-foreground dark:text-muted-foreground">{passed ? <><CheckCircle2 className="mr-1 inline text-success-600" size={13} />Média mínima atingida</> : average === null ? <><LockKeyhole className="mr-1 inline" size={13} />Ainda sem avaliações lançadas</> : "Continue acompanhando suas avaliações"}</p></div>; })}</div><div className="mt-5 border-t border-border/70 pt-4 text-[11px] text-muted-foreground dark:text-muted-foreground">Período analisado: {attendanceSummary.periodStart && attendanceSummary.periodEnd ? `${new Date(`${attendanceSummary.periodStart}T12:00:00`).toLocaleDateString("pt-BR")} a ${new Date(`${attendanceSummary.periodEnd}T12:00:00`).toLocaleDateString("pt-BR")}` : "nenhuma chamada registrada"}. {attendanceSummary.excused ? `${attendanceSummary.excused} justificativa(s). ` : ""}{attendanceRuleLabel(attendanceSummary.excusedPolicy)}</div></article>; })}</div>}</main>;
}

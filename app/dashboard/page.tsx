import Link from "next/link";
import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getUserEnrollments, getCertificates, getUserActivityProgress, getResumeLesson } from "@/lib/db";
import { db } from "@/lib/db";
import { externalClassAttendance, externalClassGrades, externalClasses, externalStudents, users } from "@/drizzle/schema";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { calculateCourseGrade } from "@/lib/course-grading";
import { formatAcademicStatus, getAcademicStatus, normalizeExternalGrade, summarizeStudentAttendance } from "@/lib/external-academic-summary";
import { BookOpen, Award, CheckSquare, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WeeklyGoalsWidget } from "./metas-semanais";
import { ClassroomGradesNotificationBanner } from "./classroom-notifications";
import { ClassroomImportAction } from "@/components/classroom-import-action";
import { WeeklyProgressChart } from "@/components/weekly-progress-chart";
import { StreakCelebrationModal } from "@/components/streak-celebration-modal";
import { MedalNotificationAlert } from "@/components/medal-notification-alert";
import { DashboardPdfExport } from "./dashboard-pdf-export";
import { isLearnerVisibleCourse } from "@/lib/course-visibility";
import dynamicImport from "next/dynamic";

// Fase 6: card gratuito fora do bundle inicial do dashboard (A14).
const FreeEnrichmentCard = dynamicImport(
  () => import("@/components/free-enrichment-card").then((mod) => mod.FreeEnrichmentCard),
  { loading: () => null },
);

export const dynamic = "force-dynamic";

export const metadata = { title: "Área do Aluno | Anderson Palafoz" };

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const userId = parseInt(session?.user?.id ?? "");
  if (session?.user?.mustChangePassword && session.user.role === "user") redirect("/primeiro-acesso");

  let enrollments: Awaited<ReturnType<typeof getUserEnrollments>> = [];
  let certificates: Awaited<ReturnType<typeof getCertificates>> = [];
  let atividades: Awaited<ReturnType<typeof getUserActivityProgress>> = [];
  let externalAcademic: Array<{ className: string; courseName: string; hasUnits: boolean; unitCount: number; gradingScope: string; passingAverage: number; status: ReturnType<typeof getAcademicStatus>; attendanceRate: number | null; absent: number; totalClasses: number; gradeCount: number; units: Array<{ number: number; average: number | null; minimum: number; ratio: number }> }> = [];

  if (!isNaN(userId) && userId > 0) {
    const results = await Promise.allSettled([
      getUserEnrollments(userId),
      getCertificates(userId),
      getUserActivityProgress(userId),
    ]);
    if (results[0].status === "fulfilled") enrollments = results[0].value;
    if (results[1].status === "fulfilled") certificates = results[1].value;
    if (results[2].status === "fulfilled") atividades = results[2].value;
    results.forEach((result, index) => {
      if (result.status === "rejected") console.error(`[Dashboard] Falha na consulta ${index + 1}:`, result.reason);
    });

    try {
      const account = session?.user?.email ? await db.query.users.findFirst({ where: eq(users.email, session.user.email.trim().toLowerCase()) }) : null;
      // Só conta aprovada e não excluída, e só registros vinculados a ela:
      // userId próprio ou, no legado sem vínculo, e-mail igual ao da conta.
      if (account && !account.deletedAt && account.approvalStatus === "approved") {
        const accountEmail = account.email?.trim().toLowerCase();
        const externalRecords = await db.query.externalStudents.findMany({
          where: accountEmail
            ? or(
                eq(externalStudents.userId, account.id),
                and(isNull(externalStudents.userId), eq(externalStudents.email, accountEmail)),
              )
            : eq(externalStudents.userId, account.id),
        });
        const classIds = [...new Set(externalRecords.map((student) => student.externalClassId))];
        if (classIds.length > 0) {
          const classes = await db.query.externalClasses.findMany({ where: inArray(externalClasses.id, classIds) });
          const gradeRows = await db.query.externalClassGrades.findMany({ where: inArray(externalClassGrades.studentId, externalRecords.map((student) => student.id)) });
          const attendanceRows = await db.query.externalClassAttendance.findMany({ where: inArray(externalClassAttendance.externalClassId, classIds) });
          externalAcademic = classes.map((externalClass) => {
            const records = externalRecords.filter((student) => student.externalClassId === externalClass.id);
            const grades = gradeRows.filter((grade) => records.some((student) => student.id === grade.studentId));
            const result = calculateCourseGrade({ hasUnits: externalClass.hasUnits, unitCount: externalClass.unitCount, gradingScope: externalClass.gradingScope, passingAverage: externalClass.passingAverage, unitPassingAverages: externalClass.unitPassingAverages }, grades.map((grade) => ({ score: normalizeExternalGrade(grade.score, grade.maxScore), unit: grade.unitNumber })));
            const attendanceSummary = summarizeStudentAttendance(attendanceRows.filter((record) => record.externalClassId === externalClass.id), records[0]?.id || 0, externalClass.startDate ? new Date(externalClass.startDate).toISOString().slice(0, 10) : null, externalClass.endDate ? new Date(externalClass.endDate).toISOString().slice(0, 10) : null);
            return { className: externalClass.className, courseName: externalClass.courseName, hasUnits: Boolean(externalClass.hasUnits), unitCount: result.units.length || 1, gradingScope: result.scope, passingAverage: result.passingAverage, status: getAcademicStatus(result, attendanceSummary, externalClass.maxAbsencePercent), attendanceRate: attendanceSummary.attendanceRate, absent: attendanceSummary.absent, totalClasses: attendanceSummary.totalClasses, gradeCount: grades.length, units: result.units.map((unit) => ({ number: unit.unit, average: unit.average, minimum: unit.passingAverage, ratio: unit.average === null ? 0 : Math.min(100, (unit.average / 10) * 100) })) };
          });
        }
      }
    } catch (error) {
      console.error("[Dashboard] Falha ao carregar dados de turmas externas:", error);
    }
  }

  const learnerEnrollments = enrollments.filter((enrollment) => enrollment.course && isLearnerVisibleCourse(enrollment.course));
  const cursosAtivos = await Promise.all(
    learnerEnrollments
      .filter((enrollment) => enrollment.status === "active")
      .map(async (enrollment) => ({
        ...enrollment,
        resume: enrollment.course ? await getResumeLesson(userId, enrollment.course.id).catch((error) => {
          console.error("[Dashboard] Falha ao carregar a última aula:", error);
          return null;
        }) : null,
      })),
  );
  const atividadesPendentes = atividades.filter((activity) => activity.status !== "completed");
  const primeiroNome = session?.user?.name?.split(" ")[0] || "aluno(a)";
  const hoje = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bahia" }).format(new Date());

  const metrics = [
    { label: "Cursos ativos", value: cursosAtivos.length, icon: BookOpen, href: "/dashboard/cursos", action: "Ver meus cursos", tone: "border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300" },
    { label: "Atividades pendentes", value: atividadesPendentes.length, icon: CheckSquare, href: "/dashboard/atividades", action: atividadesPendentes.length > 0 ? "Resolver agora" : "Ver atividades", tone: "bg-warn-50 text-warn-700 dark:bg-warn-950/40 dark:text-warn-300" },
    { label: "Certificados obtidos", value: certificates.length, icon: Award, href: "/dashboard/certificados", action: "Ver certificados", tone: "bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300" },
  ];

  // Próximo passo principal, só com dados já buscados acima.
  const cursoRetomada = cursosAtivos[0];
  const proximoPasso = atividadesPendentes.length > 0
    ? {
        titulo: `${atividadesPendentes.length} ${atividadesPendentes.length === 1 ? "atividade pendente" : "atividades pendentes"}`,
        descricao: "Comece por elas para não acumular entregas.",
        href: "/dashboard/atividades",
        cta: "Ver atividades",
      }
    : cursoRetomada
      ? {
          titulo: cursoRetomada.resume?.lesson?.title || cursoRetomada.course?.title || "Continue seu curso",
          descricao: cursoRetomada.resume?.lesson
            ? `Próxima aula de ${cursoRetomada.course?.title || "seu curso"}.`
            : "Retome de onde você parou.",
          href: cursoRetomada.resume?.lesson
            ? `/cursos/${cursoRetomada.course?.id}/aulas/${cursoRetomada.resume.lesson.id}`
            : `/cursos/${cursoRetomada.course?.id}`,
          cta: cursoRetomada.resume?.lesson ? "Continuar aula" : "Abrir curso",
        }
      : {
          titulo: "Escolha seu primeiro curso",
          descricao: "Você ainda não tem curso ativo. Veja o catálogo e comece pelo seu nível.",
          href: "/cursos",
          cta: "Explorar cursos",
        };

  return (
    <div className="min-w-0 space-y-8 pb-16">
      <StreakCelebrationModal />
      <MedalNotificationAlert />

      <header className="dashboard-hero flex flex-col gap-4 rounded-lg border border-border p-5 sm:flex-row sm:items-end sm:justify-between sm:p-7 dark:border-border">
        <div className="min-w-0">
          <span className="section-kicker">Área do aluno</span>
          <h1 className="mt-3 break-words text-3xl font-black tracking-tight text-foreground sm:text-4xl">Olá, {primeiroNome}</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">Aqui está um resumo do seu progresso e dos próximos passos.</p>
        </div>
        <div className="flex shrink-0 items-center">
          <DashboardPdfExport
            userName={session?.user?.name || "Aluno(a)"}
            enrollmentsCount={learnerEnrollments.length}
            certificatesCount={certificates.length}
            pendingActivitiesCount={atividadesPendentes.length}
            coursesData={learnerEnrollments.map((e) => ({
              title: e.course?.title || `Curso #${e.courseId}`,
              level: e.course?.level || "Geral",
              progress: e.progress ?? 0,
              status: e.status,
            }))}
          />
        </div>
      </header>

      <section aria-label="Continuar hoje" className="flex min-w-0 flex-col gap-4 rounded-lg border-l-8 border-l-[#B5121B] on-brand bg-[#0B1F3A] p-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0">
          <p className="text-base font-black uppercase tracking-[0.08em] text-white/85">Continuar hoje · {hoje}</p>
          <h2 className="mt-1 break-words text-xl font-black leading-snug text-white sm:text-2xl">{proximoPasso.titulo}</h2>
          <p className="mt-1 break-words text-base leading-6 text-white/85">{proximoPasso.descricao}</p>
        </div>
        <Link href={proximoPasso.href} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1F3A]">
          {proximoPasso.cta} <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </section>

      {/* Banner de Notificações de Notas do Google Classroom */}
      <ClassroomGradesNotificationBanner />

      <FreeEnrichmentCard />

      <section aria-label="Resumo acadêmico" className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {metrics.map(({ label, value, icon: Icon, href, action, tone }) => (
          <Link key={label} href={href} className="metric-card interactive-card block min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2" aria-label={`${label}: ${value}. ${action}`}>
            <div className="flex items-start justify-between gap-4">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${tone}`}><Icon size={21} aria-hidden="true" /></div>
              <span className="text-3xl font-black tracking-tight text-foreground">{value}</span>
            </div>
            <p className="mt-4 break-words text-base font-semibold text-muted-foreground">{label}</p>
            <p className="mt-2 inline-flex min-h-11 items-center gap-1 text-base font-black text-primary">{action} <ArrowRight size={16} aria-hidden="true" /></p>
          </Link>
        ))}
      </section>

      {externalAcademic.length > 0 && <section aria-label="Médias acadêmicas por unidade" className="space-y-4"><div><span className="muted-label">Acompanhamento acadêmico</span><h2 className="mt-1 text-2xl font-black tracking-tight text-foreground">Médias por unidade</h2><p className="mt-1 text-sm text-muted-foreground">Veja sua média atual comparada ao mínimo exigido em cada unidade.</p></div><div className="grid gap-5 lg:grid-cols-2">{externalAcademic.map((course) => <article key={`${course.className}-${course.courseName}`} className="surface-card rounded-lg p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words text-lg font-black leading-snug text-foreground">{course.courseName}</h3><p className="mt-1 text-xs font-semibold text-muted-foreground">{course.className} · {course.gradingScope === "unit" ? "Aprovação por unidade" : "Média geral"}</p></div><div className="flex max-w-full flex-col items-end gap-1"><span className={`max-w-full break-words rounded-lg px-2.5 py-1 text-right text-base font-black uppercase tracking-wide ${course.status === "approved" ? "bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300" : course.status === "failed" ? "bg-primary/5 text-primary dark:bg-primary/15 dark:text-brand-300" : "bg-warn-50 text-warn-700 dark:bg-warn-950/40 dark:text-warn-300"}`}>{formatAcademicStatus(course.status)}</span><span className="text-base font-bold text-muted-foreground">Mínimo {course.passingAverage.toFixed(1)}</span></div></div><div className="mt-5 grid grid-cols-1 gap-2 min-[480px]:grid-cols-3 [&>*]:min-w-0 [&_p]:break-words"><div className="rounded-lg bg-muted/50 p-3"><p className="text-base font-bold uppercase text-muted-foreground">Frequência</p><p className="mt-1 text-sm font-black text-foreground">{course.attendanceRate === null ? "—" : `${course.attendanceRate}%`}</p></div><div className="rounded-lg bg-muted/50 p-3"><p className="text-base font-bold uppercase text-muted-foreground">Faltas</p><p className="mt-1 text-sm font-black text-foreground">{course.absent}</p></div><div className="rounded-lg bg-muted/50 p-3"><p className="text-base font-bold uppercase text-muted-foreground">Avaliações</p><p className="mt-1 text-sm font-black text-foreground">{course.gradeCount}</p></div></div><div className="mt-5 space-y-4">{course.units.map((unit) => { const passed = unit.average !== null && unit.average >= unit.minimum; const progress = unit.average === null ? 0 : Math.min(100, Math.max(0, (unit.average / 10) * 100)); return <div key={unit.number}><div className="mb-1.5 flex items-center justify-between gap-3 text-xs font-bold"><span className="text-foreground">Unidade {unit.number}</span><span className={passed ? "text-success-700 dark:text-success-300" : unit.average === null ? "text-muted-foreground" : "text-warn-700 dark:text-warn-300"}>{unit.average === null ? "Sem notas" : `${unit.average.toFixed(1)} / 10 · mínimo ${unit.minimum.toFixed(1)}`}</span></div><div className="h-3 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`Média da unidade ${unit.number}`} aria-valuemin={0} aria-valuemax={10} aria-valuenow={unit.average ?? 0}><div className={`h-full rounded-full transition-all ${passed ? "bg-success-500" : unit.average === null ? "bg-muted dark:bg-muted" : "bg-warn-500"}`} style={{ width: `${progress}%` }} /></div></div>; })}</div></article>)}</div></section>}

      {/* Widget de Metas Semanais */}
      <WeeklyGoalsWidget />

      {/* Gráfico de Progresso Semanal Real */}
      <WeeklyProgressChart />

      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="muted-label">Seu próximo passo</span>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-foreground">Continuar aprendendo</h2>
          </div>
          <Link href="/cursos" className="inline-flex min-h-11 items-center gap-1 text-base font-bold text-primary transition hover:text-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">Explorar catálogo <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>

        {cursosAtivos.length === 0 ? (
          <div className="space-y-6">
            <div className="empty-state p-8 text-center sm:p-12">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-primary/5 text-primary dark:bg-primary/15 dark:text-brand-300"><BookOpen size={24} /></div>
              <h3 className="mt-4 text-xl font-black tracking-tight text-foreground">Sua próxima conquista começa aqui</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">Você ainda não está inscrito em um curso. Escolha uma trilha adequada ao seu nível ou importe uma turma do Classroom para começar.</p>
              <Button asChild className="mt-6 min-h-11 w-full text-base sm:w-auto"><Link href="/cursos">Explorar cursos <ArrowRight size={17} aria-hidden="true" /></Link></Button>
            </div>
            {/* Ação para importar do Google Classroom em painéis vazios */}
            <ClassroomImportAction />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {cursosAtivos.map((enrollment, index) => {
              const percentage = Math.min(100, Math.max(0, enrollment.resume?.percentage ?? enrollment.progress ?? 0));
              const courseHref = enrollment.resume?.lesson ? `/cursos/${enrollment.course?.id}/aulas/${enrollment.resume.lesson.id}` : `/cursos/${enrollment.course?.id}`;
              return (
                <article key={enrollment.id} className={`surface-card interactive-card overflow-hidden rounded-lg p-5 sm:p-6 ${index === 0 ? "dashboard-feature-card lg:col-span-2" : ""}`}>
                  {index === 0 && <div className="mb-4 flex items-center justify-between gap-3"><span className="section-kicker">Seu próximo passo</span><span className="rounded-lg bg-success-50 px-2.5 py-1 text-base font-black uppercase tracking-wide text-success-700 dark:bg-success-950/40 dark:text-success-300">Recomendado</span></div>}
                  <div className="flex items-start gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element -- capa de curso com URL livre cadastrada, fora da allowlist do next/image */}
                    {enrollment.course?.imageUrl ? <img src={enrollment.course.imageUrl} alt={`Capa do curso ${enrollment.course?.title || ""}`.trim()} width={96} height={64} loading="lazy" decoding="async" className="h-14 w-20 shrink-0 rounded-lg object-cover sm:h-16 sm:w-24" /> : <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-brand-400 dark:bg-primary/15 sm:h-16 sm:w-24"><BookOpen size={22} /></div>}
                    <div className="min-w-0 flex-1">
                      <span className="inline-flex rounded-lg bg-primary/5 px-2.5 py-1 text-base font-black uppercase tracking-wide text-primary dark:bg-primary/15 dark:text-brand-300">{enrollment.course?.level}</span>
                      <h3 className="mt-2 break-words text-lg font-black leading-snug text-foreground">{enrollment.course?.title}</h3>
                    </div>
                  </div>
                  <div className="mt-6 space-y-2">
                    <div className="flex justify-between text-xs font-bold text-muted-foreground"><span>Progresso do curso</span><span className="text-primary">{percentage}%</span></div>
                    <div role="progressbar" aria-label={`Progresso de ${enrollment.course?.title || "curso"}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage} className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percentage}%` }} /></div>
                  </div>
                  {enrollment.resume?.lesson && <p className="mt-4 rounded-lg border border-primary/15 bg-primary/5 px-3 py-2.5 text-xs leading-5 text-brand-900 dark:border-brand-900/50 dark:bg-brand-950/30 dark:text-brand-200"><span className="font-black">Próxima aula:</span> {enrollment.resume.lesson.title}</p>}
                  <Button asChild variant={index === 0 ? "default" : "outline"} className="mt-5 min-h-11 w-full text-base"><Link href={courseHref}>{enrollment.resume?.lesson ? "Continuar da última aula" : "Abrir curso"}<ArrowRight size={16} /></Link></Button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Seção de Histórico de Cursos Acessados e Progresso de Conclusão */}
      <section className="space-y-4 pt-4 border-t border-border/70">
        <div>
          <span className="muted-label">Registro acadêmico</span>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-foreground">Histórico de cursos acessados e progresso</h2>
          <p className="mt-1 text-sm text-muted-foreground">Linha do tempo completa de todos os cursos em que você se matriculou ou teve acesso.</p>
        </div>

        {learnerEnrollments.length === 0 ? (
          <div className="empty-state p-6 text-center sm:p-8">
            <h3 className="text-lg font-black text-foreground">Nenhum curso no seu histórico ainda</h3>
            <p className="mx-auto mt-2 max-w-md text-base leading-6 text-muted-foreground">Quando você se matricular, o curso e o seu progresso aparecem aqui.</p>
            <Button asChild className="mt-5 min-h-11 w-full text-base sm:w-auto"><Link href="/cursos">Explorar cursos <ArrowRight size={17} aria-hidden="true" /></Link></Button>
          </div>
        ) : (
          <div className="surface-card overflow-hidden rounded-lg">
            <div className="space-y-3 p-4 md:hidden">
              {learnerEnrollments.map((enr) => {
                const pct = Math.min(100, Math.max(0, enr.progress ?? 0));
                const isCompleted = pct >= 100 || enr.status === "completed";
                const formattedDate = enr.enrolledAt ? new Date(enr.enrolledAt).toLocaleDateString("pt-BR") : "—";
                return <article key={enr.id} className="rounded-lg border border-border/70 bg-background p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="break-words font-black text-foreground">{enr.course?.title || `Curso #${enr.courseId}`}</p><p className="mt-1 text-xs font-semibold uppercase text-muted-foreground">{enr.course?.level || "Geral"} · Matrícula em {formattedDate}</p></div><span className={`max-w-full break-words rounded-lg px-2.5 py-1 text-base font-black uppercase tracking-wide ${isCompleted ? "bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300" : "bg-primary/5 text-primary dark:bg-primary/15 dark:text-brand-300"}`}>{isCompleted ? "Concluído" : "Em andamento"}</span></div><div className="mt-4"><div className="flex justify-between text-xs font-bold text-muted-foreground"><span>Progresso</span><span className="text-primary">{pct}%</span></div><div role="progressbar" aria-label={`Progresso de ${enr.course?.title || `Curso ${enr.courseId}`}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} /></div></div><Button asChild variant="outline" className="mt-4 min-h-11 w-full"><Link href={`/cursos/${enr.courseId}${enr.offerIds?.[0] ? `?offerId=${enr.offerIds[0]}` : ""}`}>Acessar curso</Link></Button></article>;
              })}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="dashboard-history-table w-full text-left text-sm">
                <thead className="bg-muted/55 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Curso / Nível</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Data de Matrícula</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Progresso</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {learnerEnrollments.map((enr) => {
                    const pct = Math.min(100, Math.max(0, enr.progress ?? 0));
                    const isCompleted = pct >= 100 || enr.status === "completed";
                    const formattedDate = enr.enrolledAt ? new Date(enr.enrolledAt).toLocaleDateString("pt-BR") : "—";
                    return (
                      <tr key={enr.id} className="hover:bg-muted/30 transition-colors">
                        <td data-label="Curso / nível" className="px-5 py-4">
                          <p className="font-bold text-foreground">{enr.course?.title || `Curso #${enr.courseId}`}</p>
                          <p className="text-xs text-muted-foreground uppercase">{enr.course?.level || "Geral"}</p>
                        </td>
                        <td data-label="Data de matrícula" className="px-5 py-4 text-xs font-semibold text-muted-foreground">{formattedDate}</td>
                        <td data-label="Status" className="px-5 py-4">
                          <span className={`inline-flex rounded-lg px-2.5 py-1 text-base font-black uppercase tracking-wide ${isCompleted ? "bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300" : "bg-primary/5 text-primary dark:bg-primary/15 dark:text-brand-300"}`}>
                            {isCompleted ? "Concluído" : "Em andamento"}
                          </span>
                        </td>
                        <td data-label="Progresso" className="px-5 py-4">
                          <div className="w-32 space-y-1">
                            <div className="flex justify-between text-base font-bold text-muted-foreground">
                              <span>{pct}%</span>
                            </div>
                            <div role="progressbar" aria-label={`Progresso de ${enr.course?.title || `Curso ${enr.courseId}`}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2 overflow-hidden rounded-full bg-muted">
                              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        </td>
                        <td data-label="Ação" className="px-5 py-4 text-right">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/cursos/${enr.courseId}${enr.offerIds?.[0] ? `?offerId=${enr.offerIds[0]}` : ""}`}>Acessar</Link>
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

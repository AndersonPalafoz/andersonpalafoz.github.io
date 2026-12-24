"use client";

import { SuperadminOnlyNotice } from "@/components/superadmin-only-notice";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronLeft, GraduationCap, Loader2, Search, UserPlus, UserRound, XCircle, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useModalA11y } from "@/components/use-modal-a11y";
import { useAuth } from "@/lib/hooks/useAuth";
import { ListPagination, useListPagination } from "@/components/list-pagination";
import { personOptionLabel } from "@/lib/person-label";

interface StudentOption {
  id: number;
  name: string | null;
  email: string | null;
  approvalStatus: "pending" | "approved" | "rejected";
}

interface CourseOption {
  id: number;
  title: string;
  level: string;
}

interface Enrollment {
  id: number;
  userId: number;
  courseId: number;
  progress: number;
  status: "active" | "completed" | "paused" | "cancelled";
  enrolledAt: string;
  completedAt: string | null;
  student: StudentOption;
  course: CourseOption;
}

interface EnrollmentData {
  students: StudentOption[];
  courses: CourseOption[];
  enrollments: Enrollment[];
}

const statusLabels: Record<Enrollment["status"], string> = {
  active: "Ativa",
  completed: "Concluída",
  paused: "Pausada",
  cancelled: "Desvinculada",
};

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("pt-BR");
}

export default function AdminEnrollmentsPage() {
  const { user, isLoading: authLoading, isSuperadmin } = useAuth(true);
  const [data, setData] = useState<EnrollmentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadRequestRef = useRef(0);
  const [submitting, setSubmitting] = useState(false);
  const [busyEnrollmentId, setBusyEnrollmentId] = useState<number | null>(null);
  const [studentId, setStudentId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | Enrollment["status"]>("active");

  // Estado para o Modal de Confirmação de Desvinculação
  const [confirmingEnrollment, setConfirmingEnrollment] = useState<Enrollment | null>(null);
  const unenrollModalRef = useModalA11y(confirmingEnrollment !== null, () => { if (!busyEnrollmentId) setConfirmingEnrollment(null); });

  const loadData = useCallback(async (quiet = false) => {
    // Anti-corrida: só o pedido mais recente atualiza a tela.
    const requestId = ++loadRequestRef.current;
    try {
      if (!quiet) setLoading(true);
      const response = await fetch("/api/admin/enrollments", { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Não foi possível carregar as matrículas.");
      if (loadRequestRef.current !== requestId) return;
      setData(payload);
      setLoadError(null);
    } catch (error) {
      if (loadRequestRef.current !== requestId) return;
      // Erro ≠ nenhuma matrícula: sem dados, a tela mostra o erro com
      // "Tentar novamente"; com dados já carregados, mantém a lista.
      setLoadError(error instanceof Error ? error.message : "Não foi possível carregar as matrículas.");
      toast.error(error instanceof Error ? error.message : "Não foi possível carregar as matrículas.");
    } finally {
      if (loadRequestRef.current === requestId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !isSuperadmin) return;

    const timer = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timer);
  }, [authLoading, loadData, isSuperadmin]);

  const filteredEnrollments = useMemo(() => {
    if (!data) return [];
    const normalizedSearch = search.trim().toLowerCase();
    return data.enrollments.filter((enrollment) => {
      const matchesStatus = statusFilter === "all" || enrollment.status === statusFilter;
      const searchable = `${enrollment.student.name || ""} ${enrollment.student.email || ""} ${enrollment.course.title}`.toLowerCase();
      return matchesStatus && (!normalizedSearch || searchable.includes(normalizedSearch));
    });
  }, [data, search, statusFilter]);
  const enrollmentsPagination = useListPagination(filteredEnrollments, 20, [search, statusFilter]);

  const handleEnroll = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!studentId || !courseId) {
      toast.error("Selecione um aluno e um curso para continuar.");
      return;
    }

    try {
      setSubmitting(true);
      const response = await fetch("/api/admin/enrollments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: Number(studentId), courseId: Number(courseId) }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível criar a matrícula.");
      toast.success(payload.message || "Aluno matriculado com sucesso.");
      setStudentId("");
      setCourseId("");
      await loadData(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível criar a matrícula.");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmUnenroll = async () => {
    if (!confirmingEnrollment) return;
    const enrollment = confirmingEnrollment;

    try {
      setBusyEnrollmentId(enrollment.id);
      const response = await fetch(`/api/admin/enrollments?enrollmentId=${enrollment.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enrollmentId: enrollment.id }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Não foi possível desvincular a matrícula.");
      toast.success(payload.message || "Aluno desvinculado do curso.");
      setConfirmingEnrollment(null);
      await loadData(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível desvincular a matrícula.");
    } finally {
      setBusyEnrollmentId(null);
    }
  };

  if (!authLoading && (!user || !isSuperadmin)) return <SuperadminOnlyNotice area="A gestão de matrículas" />;
  if (authLoading || loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center gap-3" role="status" aria-label="Carregando matrículas"><Loader2 className="animate-spin text-primary" size={32} aria-hidden="true" /><p className="text-base font-semibold text-muted-foreground">Carregando matrículas…</p></div>;
  }

  if (loadError && !data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div role="alert" className="max-w-md rounded-lg border border-primary/25 bg-card p-6 text-center shadow-sm">
          <p className="font-bold text-primary">Não foi possível carregar as matrículas.</p>
          <p className="mt-2 text-sm text-muted-foreground">{loadError} Isso não quer dizer que não haja matrícula registrada.</p>
          <Button type="button" onClick={() => void loadData()} className="mt-4 min-h-11 bg-primary px-5 font-bold text-white hover:bg-[#8F0E15]">Tentar novamente</Button>
        </div>
      </div>
    );
  }


  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card text-card-foreground">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <Link href="/admin" className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-muted-foreground dark:text-muted-foreground hover:text-primary">
              <ChevronLeft size={16} /> Voltar ao painel
            </Link>
            <h1 className="text-2xl font-black text-foreground dark:text-foreground">Matrículas</h1>
            <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground">Eu vinculo os alunos aos cursos e guardo o histórico mesmo quando alguém desiste.</p>
            <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground">Visão de matrículas do curso interno. O registro completo do aluno (turmas, frequência, notas e planilhas) fica no <Link href="/professor/alunos/diretorio" className="inline-flex min-h-11 items-center font-semibold text-primary hover:text-[#8F0E15] hover:underline">diretório e ficha única</Link>.</p>
          </div>
          <div className="hidden h-12 w-12 items-center justify-center rounded-lg bg-primary/5 text-primary sm:flex"><GraduationCap size={26} /></div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        {/* Modal de Confirmação de Desvinculação com Progresso Atual */}
        {confirmingEnrollment && (
          <div className="modal-overlay animate-fadeIn" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busyEnrollmentId) setConfirmingEnrollment(null); }}>
            <div ref={unenrollModalRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="desvincular-title" className="modal-panel w-full max-w-md rounded-lg bg-card text-card-foreground p-6 shadow-lg space-y-4 outline-none">
              <div className="flex items-center gap-3 text-primary">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/5"><AlertTriangle size={24} /></div>
                <div>
                  <h3 id="desvincular-title" className="text-lg font-bold text-foreground dark:text-foreground">Confirmar Desvinculação</h3>
                  <p className="text-base leading-6 text-muted-foreground dark:text-muted-foreground">Esta ação suspenderá o acesso do aluno ao curso selecionado.</p>
                </div>
              </div>

              <div className="space-y-2 break-words rounded-lg border border-border bg-background p-4 text-sm">
                <p><strong className="text-foreground dark:text-foreground">Aluno:</strong> {confirmingEnrollment.student.name || confirmingEnrollment.student.email}</p>
                <p><strong className="text-foreground dark:text-foreground">Curso:</strong> {confirmingEnrollment.course.title}</p>
                <div className="pt-2 border-t border-border">
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-muted-foreground dark:text-muted-foreground">Progresso atual do aluno:</span>
                    <span className="text-primary font-bold">{confirmingEnrollment.progress}% concluído</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted dark:bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, confirmingEnrollment.progress))}%` }} />
                  </div>
                </div>
              </div>

              <p className="text-base leading-6 text-muted-foreground dark:text-muted-foreground">O histórico acadêmico e as notas serão mantidos no banco de dados, mas o aluno perderá o acesso ativo ao curso.</p>

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" onClick={() => setConfirmingEnrollment(null)} className="min-h-11">Cancelar</Button>
                <Button type="button" variant="destructive" onClick={() => void confirmUnenroll()} disabled={busyEnrollmentId === confirmingEnrollment.id} className="min-h-11 font-bold">
                  {busyEnrollmentId === confirmingEnrollment.id ? <Loader2 size={16} className="animate-spin mr-2" /> : null} Sim, Desvincular Aluno
                </Button>
              </div>
            </div>
          </div>
        )}

        <section className="rounded-lg border border-border bg-card text-card-foreground p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary"><UserPlus size={20} /></div>
            <div>
              <h2 className="text-lg font-bold text-foreground dark:text-foreground">Matricular aluno em um curso</h2>
              <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground">A nova matrícula começa com progresso de 0%. Matrículas desvinculadas podem ser reativadas com o progresso preservado.</p>
            </div>
          </div>
          <form onSubmit={handleEnroll} className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <label className="block text-sm font-semibold text-foreground dark:text-muted-foreground">
              Aluno
              <select value={studentId} onChange={(event) => setStudentId(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-border dark:border-border bg-card text-card-foreground px-3 text-sm font-normal text-foreground dark:text-foreground outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-primary/15">
                <option value="">Selecione um aluno</option>
                {data?.students.map((student) => <option key={student.id} value={student.id}>{personOptionLabel(student)} — {student.approvalStatus === "approved" ? "Aprovado" : student.approvalStatus === "rejected" ? "Recusado — não pode ser matriculado" : "Acesso pendente"}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-foreground dark:text-muted-foreground">
              Curso
              <select value={courseId} onChange={(event) => setCourseId(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-border dark:border-border bg-card text-card-foreground px-3 text-sm font-normal text-foreground dark:text-foreground outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-primary/15">
                <option value="">Selecione um curso</option>
                {data?.courses.map((course) => <option key={course.id} value={course.id}>{course.title} — {course.level}</option>)}
              </select>
            </label>
            <Button type="submit" disabled={submitting} className="h-11 rounded-lg bg-primary px-5 font-bold text-white hover:bg-[#8F0E15]">
              {submitting ? <Loader2 size={17} className="animate-spin" /> : <UserPlus size={17} />}
              {submitting ? "Salvando..." : "Matricular"}
            </Button>
          </form>
        </section>

        <section className="rounded-lg border border-border bg-card text-card-foreground p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-foreground dark:text-foreground">Matrículas registradas</h2>
              <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground">Desvincule uma matrícula apenas quando houver desistência ou erro de cadastro.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="relative block">
                <Search size={16} className="absolute left-3 top-3 text-muted-foreground dark:text-muted-foreground" />
                <input aria-label="Buscar matrícula por aluno ou curso" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar aluno ou curso" className="h-11 w-full rounded-lg border border-border dark:border-border pl-9 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-primary/15 sm:w-64" />
              </label>
              <select aria-label="Filtrar matrículas por status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | Enrollment["status"])} className="h-11 rounded-lg border border-border dark:border-border bg-card text-card-foreground px-3 text-sm text-foreground dark:text-muted-foreground outline-none focus:border-brand-500">
                <option value="active">Ativas</option>
                <option value="all">Todas</option>
                <option value="completed">Concluídas</option>
                <option value="paused">Pausadas</option>
                <option value="cancelled">Desvinculadas</option>
              </select>
            </div>
          </div>

          {filteredEnrollments.length === 0 ? (
            <div className="empty-state py-12">
              <UserRound className="mx-auto text-muted-foreground dark:text-muted-foreground" size={28} />
              <p className="mt-3 text-sm font-semibold text-foreground dark:text-muted-foreground">Nenhuma matrícula encontrada</p>
              <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground">Ajuste os filtros ou crie uma nova matrícula acima.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {enrollmentsPagination.pageItems.map((enrollment) => {
                const isCancelled = enrollment.status === "cancelled";
                return (
                  <div key={enrollment.id} className={`flex flex-col gap-4 rounded-lg border p-4 transition sm:flex-row sm:items-center sm:justify-between ${isCancelled ? "border-border bg-background opacity-75" : "border-border bg-card text-card-foreground hover:border-primary/25"}`}>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-foreground dark:text-foreground">{enrollment.student.name || "Aluno sem nome"}</h3>
                        <span className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${isCancelled ? "bg-muted dark:bg-muted text-muted-foreground dark:text-muted-foreground" : enrollment.status === "completed" ? "bg-success-100 dark:bg-success-950/40 text-success-700 dark:text-success-300" : "bg-brand-50 dark:bg-stone-900/40 text-brand-700 dark:text-brand-200"}`}>{statusLabels[enrollment.status]}</span>
                      </div>
                      <p className="mt-1 break-all text-xs text-muted-foreground dark:text-muted-foreground">{enrollment.student.email || "E-mail não informado"}</p>
                      <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-foreground dark:text-muted-foreground"><GraduationCap size={15} className="text-primary" /> {enrollment.course.title} <span className="font-normal text-muted-foreground dark:text-muted-foreground">· {enrollment.course.level}</span></p>
                    </div>
                    <div className="flex items-center gap-4 sm:justify-end">
                      <div className="min-w-28 text-left sm:text-right">
                        <p className="text-xs text-muted-foreground dark:text-muted-foreground">Progresso</p>
                        <p className="font-bold text-foreground dark:text-foreground">{`${enrollment.progress}%`}</p>
                        <p className="text-[11px] text-muted-foreground dark:text-muted-foreground">Desde {formatDate(enrollment.enrolledAt)}</p>
                      </div>
                      {!isCancelled ? (
                        <Button type="button" variant="outline" onClick={() => setConfirmingEnrollment(enrollment)} disabled={busyEnrollmentId === enrollment.id} aria-label={`Desvincular ${enrollment.student.name || enrollment.student.email || "aluno"} do curso ${enrollment.course.title}`} className="h-11 rounded-lg border-primary/25 px-3 text-primary hover:bg-primary/5 hover:text-primary">
                          {busyEnrollmentId === enrollment.id ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
                          <span className="hidden sm:inline">Desvincular</span>
                        </Button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground dark:text-muted-foreground"><CheckCircle2 size={15} /> Histórico preservado</span>
                      )}
                    </div>
                  </div>
                );
              })}
              <ListPagination {...enrollmentsPagination} onPageChange={enrollmentsPagination.setPage} itemLabel="matrículas" />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

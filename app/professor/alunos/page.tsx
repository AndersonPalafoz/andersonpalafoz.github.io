"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Check, Clock3, Loader2, RefreshCw, Search, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";

type AcademicStudent = {
  courseOfferStudentId: number | null;
  externalStudentId?: number | null;
  userId?: number | null;
  name: string | null;
  socialName?: string | null;
  email: string | null;
  studentIdNumber?: string | null;
  status: string;
  notes?: string | null;
  createdAt?: string;
  approvalStatus?: string;
};

type AcademicContext = { offerId: number | null; classId: number | null; courseId: number | null };

export default function ProfessorAlunosPage() {
  const searchParams = useSearchParams();
  const offerId = searchParams.get("offerId");
  const classId = searchParams.get("classId");
  const contextual = Boolean(offerId || classId);
  const { data: session, status: sessionStatus } = useSession();
  const isAdmin = session?.user?.role === "admin" || session?.user?.role === "super_admin";
  // Solicitação de cadastro é da administração; professor abre alunos
  // pelo contexto das próprias turmas/ofertas ou pelo diretório.
  const pendingRestricted = !contextual && sessionStatus === "authenticated" && !isAdmin;
  const [students, setStudents] = useState<AcademicStudent[]>([]);
  const [context, setContext] = useState<AcademicContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const loadStudents = useCallback(async (signal?: AbortSignal) => {
    try {
      if (signal?.aborted) return;
      setLoading(true);
      const params = new URLSearchParams();
      if (offerId) params.set("offerId", offerId);
      if (classId) params.set("classId", classId);
      const response = await fetch(`/api/professor/students${params.toString() ? `?${params}` : ""}`, { cache: "no-store", signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao carregar alunos");
      if (!signal?.aborted) {
        setStudents(data.students || []);
        setContext(data.context || null);
        setError(null);
      }
    } catch (err) {
      if (!signal?.aborted) {
        const message = err instanceof Error ? err.message : "Falha ao carregar alunos";
        setError(message);
        toast.error("Não foi possível carregar os alunos.", { description: message });
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [offerId, classId]);

  useEffect(() => {
    if (sessionStatus === "loading") return;
    if (pendingRestricted) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => { void loadStudents(controller.signal); }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadStudents, pendingRestricted, sessionStatus]);

  const review = async (userId: number, action: "approve" | "reject") => {
    try {
      setActionId(userId);
      const response = await fetch("/api/professor/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao revisar solicitação");
      setStudents((current) => current.filter((student) => student.userId !== userId));
      toast.success(action === "approve" ? "Aluno aprovado." : "Solicitação recusada.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao revisar solicitação");
    } finally {
      setActionId(null);
    }
  };

  const showLoading = loading && !pendingRestricted;
  const filteredStudents = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return students;
    return students.filter((student) => `${student.name || ""} ${student.socialName || ""} ${student.email || ""} ${student.studentIdNumber || ""}`.toLowerCase().includes(normalizedQuery));
  }, [query, students]);

  const title = contextual ? "Alunos da oferta" : pendingRestricted ? "Alunos" : "Solicitações de alunos";
  const description = contextual
    ? "Gerencie a lista acadêmica desta oferta. A conta no site é opcional e não impede o controle de matrícula, frequência ou notas."
    : pendingRestricted
      ? "Solicitações de cadastro são revisadas pela administração. Para ver seus alunos, abra uma turma ou oferta sua, ou use o diretório e a ficha única."
      : "Revise solicitações de acesso de alunos com conta. Alunos externos sem conta são gerenciados dentro de uma oferta acadêmica.";

  return (
    <main className="min-h-screen bg-muted/60 px-4 py-8 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="rounded-lg border border-border bg-white p-6 shadow-sm dark:border-border dark:bg-card sm:p-8">
          <Link href="/professor" className="mb-4 inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary hover:underline"><ArrowLeft size={16} aria-hidden="true" /> Voltar ao painel do professor</Link>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="section-kicker">Seus alunos</p>
              <h1 className="mt-2 text-3xl font-bold text-foreground dark:text-foreground">{title}</h1>
              <p className="mt-2 max-w-2xl text-muted-foreground dark:text-muted-foreground">{description}</p>
              {context && <p className="mt-3 inline-flex rounded-lg border border-border bg-muted px-3 py-1 text-base font-bold text-primary dark:border-border dark:bg-card dark:text-brand-300">{context.offerId ? `Oferta #${context.offerId}` : "Turma externa"} · {students.length} {students.length === 1 ? "registro acadêmico" : "registros acadêmicos"}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/professor/alunos/diretorio" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-base font-bold text-white hover:bg-[#8F0E15]">Diretório e ficha única</Link>
              <button type="button" onClick={() => void loadStudents()} disabled={showLoading || pendingRestricted} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-primary/25 px-3 text-base font-bold text-primary hover:bg-primary/5 disabled:opacity-60" aria-label="Atualizar alunos"><RefreshCw size={15} aria-hidden="true" className={showLoading ? "animate-spin" : ""} /> Atualizar</button>
              <div className="flex items-center gap-2 rounded-lg bg-primary/5 px-4 py-3 text-base font-semibold text-primary"><Clock3 size={18} aria-hidden="true" /> {students.length}</div>
            </div>
          </div>
        </header>

        {error && <div role="alert" className="rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-base font-semibold text-primary">{error}</div>}

        <section className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card">
          {showLoading ? <div className="space-y-3 p-6" aria-busy="true"><div className="h-20 animate-pulse rounded-lg bg-muted dark:bg-muted" /><div className="h-20 animate-pulse rounded-lg bg-muted dark:bg-muted" /><p className="text-center text-base text-muted-foreground dark:text-muted-foreground">Carregando alunos…</p></div> : (
            <div className="divide-y divide-border dark:divide-border">
              {students.length > 0 && <div className="p-4 sm:px-6"><label className="relative block"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} className="h-11 w-full rounded-lg border border-border bg-muted/60 pl-9 pr-3 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-border dark:bg-background dark:text-foreground" placeholder="Buscar por nome, e-mail ou matrícula" aria-label="Buscar alunos" /></label></div>}
              {filteredStudents.length === 0 && <EmptyState icon={<UserCheck size={24} aria-hidden="true" />} title={contextual ? "Nenhum aluno nesta oferta" : pendingRestricted ? "Abra seus alunos por uma turma" : "Nenhuma solicitação pendente"} description={contextual ? "Alunos externos podem ser matriculados sem possuir conta no site." : pendingRestricted ? "Use o diretório e a ficha única, ou entre pela turma/oferta para ver só os seus alunos." : "Novas solicitações aparecerão aqui para revisão."} className="px-4 py-8 sm:p-12" />}
              {filteredStudents.map((student) => {
                const pendingRequest = !contextual && student.approvalStatus === "pending" && student.userId;
                return <article key={student.courseOfferStudentId ?? `request-${student.userId}`} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div>
                    <h2 className="break-words font-bold text-foreground dark:text-foreground">{student.socialName || student.name || "Aluno sem nome"}</h2>
                    <p className="break-all text-base text-muted-foreground dark:text-muted-foreground">{student.email || "Sem conta vinculada"}</p>
                    <p className="sr-only" aria-live="polite">{filteredStudents.length} {filteredStudents.length === 1 ? "aluno" : "alunos"} na lista</p><div className="mt-2 flex flex-wrap gap-2 text-base">
                      <span className="rounded-lg bg-muted px-2 py-1 font-semibold text-muted-foreground dark:bg-muted dark:text-muted-foreground">{student.courseOfferStudentId ? `Matrícula acadêmica: ${student.courseOfferStudentId}` : "Sem matrícula registrada"}</span>
                      <span className={`rounded-lg px-2 py-1 font-semibold ${student.userId ? "border border-border bg-muted text-success-700 dark:border-border dark:bg-card dark:text-success-300" : "border border-border bg-muted text-warn-700 dark:border-border dark:bg-card dark:text-warn-300"}`}>{student.userId ? "Conta vinculada" : "Sem conta no site"}</span>
                      {student.studentIdNumber && <span className="rounded-lg bg-muted px-2 py-1 font-semibold text-muted-foreground dark:bg-muted dark:text-muted-foreground">Registro: {student.studentIdNumber}</span>}
                    </div>
                  </div>
                  {!pendingRequest && (
                    <nav aria-label={`Ficha única de ${student.socialName || student.name || "aluno"}`} className="flex flex-wrap gap-2 text-base font-semibold">
                      <Link
                        className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-base font-bold text-white hover:bg-[#8F0E15]"
                        href={`/professor/alunos/ficha?key=${encodeURIComponent(
                          student.userId
                            ? `user-${student.userId}`
                            : student.externalStudentId
                              ? `external-${student.externalStudentId}`
                              : `offer-student-${student.courseOfferStudentId}`,
                        )}`}
                      >
                        Abrir ficha única
                      </Link>
                    </nav>
                  )}
                  {pendingRequest && <div className="flex flex-col gap-2 sm:flex-row"><button disabled={actionId === student.userId} onClick={() => void review(student.userId!, "reject")} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-primary/25 px-4 py-2 text-base font-semibold text-primary hover:bg-primary/5 disabled:opacity-60"><UserX size={16} aria-hidden="true" /> Recusar</button><button disabled={actionId === student.userId} onClick={() => void review(student.userId!, "approve")} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-success-600 px-4 py-2 text-base font-semibold text-white hover:bg-success-700 disabled:opacity-60">{actionId === student.userId ? <Loader2 className="animate-spin" size={16} /> : <Check size={16} aria-hidden="true" />} Aprovar aluno</button></div>}
                </article>;
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

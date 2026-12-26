"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Award, BookOpen, Building2, Calendar, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface StudentPortalEnrollment {
  student: {
    id: number;
    name: string;
    email: string | null;
    studentIdNumber: string | null;
    status: string;
    notes: string | null;
  };
  classItem: {
    id: number;
    institution: string;
    className: string;
    courseName: string;
    academicTerm: string;
    description: string | null;
  };
  grades: Array<{
    id: number;
    assessmentTitle: string;
    score: string;
    maxScore: string;
    feedback: string | null;
    createdAt: string;
  }>;
  materials: Array<{
    id: number;
    title: string;
    downloadUrl: string;
    description: string | null;
  }>;
  attendanceStats: {
    totalClasses: number;
    countedClasses?: number;
    presentCount: number;
    excusedCount?: number;
    attendanceRate: number | null;
    excusedPolicyLabel?: string;
  };
}

export default function MeusCursosExternosPage() {
  const [enrollments, setEnrollments] = useState<StudentPortalEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const fetchPortal = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        const res = await fetch("/api/aluno/portal");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao carregar dados do aluno.");
        setEnrollments(data.enrollments || []);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erro ao carregar cursos.";
        setLoadError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };
    void fetchPortal();
  }, [reloadCount]);

  return (
    <main className="min-h-screen bg-muted/60 p-4 font-sans sm:p-6 text-foreground dark:bg-background dark:text-foreground md:p-10">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="flex items-center justify-between border-b border-border pb-6 dark:border-border">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:bg-muted dark:border-border dark:text-muted-foreground"
                aria-label="Voltar ao dashboard" title="Voltar ao Dashboard"
              >
                <ArrowLeft size={18} />
              </Link>
              <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight text-foreground dark:text-foreground">
                <BookOpen className="text-primary" size={26} /> Feedbacks e materiais da turma
              </h1>
            </div>
            <p className="text-base leading-6 text-muted-foreground dark:text-muted-foreground sm:pl-14">
              Notas com feedback do professor e materiais da sua turma externa. Médias por unidade e frequência ficam na <Link href="/dashboard/aluno-externo" className="inline-flex min-h-11 items-center font-bold text-primary hover:text-[#8F0E15] hover:underline">área externa</Link>.
            </p>
          </div>
        </header>

        {loading ? (
          <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-3 py-24 text-center text-base font-semibold text-muted-foreground">
            <Loader2 size={24} className="animate-spin text-primary" aria-hidden="true" /> Carregando seus registros acadêmicos…
          </div>
        ) : loadError ? (
          <div role="alert" className="empty-state space-y-3 p-6 shadow-sm sm:p-10"><Building2 size={32} className="mx-auto text-primary" aria-hidden="true" /><h3 className="text-lg font-black text-foreground">Não foi possível consultar suas turmas</h3><p className="mx-auto max-w-lg text-base leading-6 text-muted-foreground">{loadError} Isso não quer dizer que você não tenha turma vinculada.</p><button type="button" onClick={() => setReloadCount((count) => count + 1)} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Tentar novamente</button></div>
        ) : enrollments.length === 0 ? (
          <div className="empty-state space-y-3 p-6 shadow-sm sm:p-10">
            <Building2 size={32} className="mx-auto text-muted-foreground" aria-hidden="true" />
            <h3 className="text-lg font-black text-foreground">Nenhum curso externo vinculado</h3>
            <p className="mx-auto max-w-lg text-base leading-6 text-muted-foreground">Seu e-mail não está associado a nenhuma turma institucional ou externa no momento. Se você faz parte de uma turma, confira se entrou com o mesmo e-mail do cadastro; seus cursos da plataforma continuam na área do aluno.</p>
            <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row"><Link href="/dashboard/cursos" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Meus cursos</Link><Link href="/dashboard" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Voltar ao dashboard</Link></div>
          </div>
        ) : (
          <div className="space-y-8">
            {enrollments.map(({ student, classItem, grades, materials, attendanceStats }) => (
              <div key={classItem.id} className="rounded-lg border border-border dark:border-border bg-white dark:bg-card p-6 md:p-8 shadow-sm space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border dark:border-border pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="max-w-full break-words text-base font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300">
                        {classItem.institution}
                      </span>
                      <span className="text-base font-bold text-muted-foreground">Período: {classItem.academicTerm}</span>
                    </div>
                    <h2 className="break-words text-xl font-black text-foreground dark:text-foreground">{classItem.className}</h2>
                    <p className="break-words text-base font-semibold text-primary dark:text-brand-300">{classItem.courseName}</p>
                  </div>
                  <div className="bg-muted/60 dark:bg-muted/60 px-4 py-3 rounded-lg text-right">
                    <p className="text-base font-bold uppercase text-muted-foreground">Aluno Matriculado</p>
                    <p className="break-words text-base font-black text-foreground dark:text-foreground">{student.name}</p>
                    {student.studentIdNumber && <p className="text-base text-muted-foreground">Matrícula: {student.studentIdNumber}</p>}
                  </div>
                </div>

                {/* Estatísticas de Frequência */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-card border border-border dark:border-border space-y-1">
                    <p className="text-base font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                      <Calendar size={14} className="text-primary" /> Frequência / Presença
                    </p>
                    <p className="text-lg font-black text-foreground dark:text-foreground">{attendanceStats.attendanceRate === null ? "—" : `${attendanceStats.attendanceRate}%`}</p>
                    <p className="text-base text-muted-foreground">{attendanceStats.presentCount} presenças em {attendanceStats.countedClasses ?? attendanceStats.totalClasses} aulas no cálculo{attendanceStats.excusedCount ? ` · ${attendanceStats.excusedCount} justificada(s)` : ""}{attendanceStats.excusedPolicyLabel ? ` · ${attendanceStats.excusedPolicyLabel}` : ""}</p>
                  </div>
                  <div className="p-4 rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-card border border-border dark:border-border space-y-1">
                    <p className="text-base font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                      <Award size={14} className="text-brand-600" /> Avaliações Realizadas
                    </p>
                    <p className="text-lg font-black text-foreground dark:text-foreground">{grades.length}</p>
                    <p className="text-base text-muted-foreground">Notas registradas pelo professor</p>
                  </div>
                  <div className="p-4 rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-card border border-border dark:border-border space-y-1">
                    <p className="text-base font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                      <FileText size={14} className="text-warn-600" /> Materiais Disponíveis
                    </p>
                    <p className="text-lg font-black text-foreground dark:text-foreground">{materials.length}</p>
                    <p className="text-base text-muted-foreground">Arquivos e links de estudo</p>
                  </div>
                </div>

                {/* Lista de Notas */}
                <div className="space-y-3">
                  <h3 className="text-base font-black uppercase tracking-wider text-muted-foreground dark:text-muted-foreground">Minhas Notas e Feedbacks</h3>
                  {grades.length === 0 ? (
                    <p className="rounded-lg bg-muted/50 px-4 py-4 text-center text-base leading-6 text-muted-foreground dark:bg-muted/20">Nenhuma nota lançada nesta turma ainda. Quando o professor registrar uma avaliação, ela aparece aqui com o feedback.</p>
                  ) : (
                    <div className="divide-y divide-border dark:divide-border border border-border dark:border-border rounded-lg px-4 py-2">
                      {grades.map(g => (
                        <div key={g.id} className="flex flex-wrap items-center justify-between gap-4 py-3 text-base">
                          <div className="min-w-0">
                            <p className="break-words font-bold text-foreground dark:text-foreground">{g.assessmentTitle}</p>
                            {g.feedback && <p className="mt-0.5 break-words italic text-muted-foreground">Feedback: &quot;{g.feedback}&quot;</p>}
                          </div>
                          <div className="text-right whitespace-nowrap">
                            <span className="px-3 py-1.5 rounded-lg border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300 font-black text-sm">
                              {g.score} / {g.maxScore}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Lista de Materiais */}
                <div className="space-y-3">
                  <h3 className="text-base font-black uppercase tracking-wider text-muted-foreground dark:text-muted-foreground">Materiais Didáticos da Turma</h3>
                  {materials.length === 0 ? (
                    <p className="rounded-lg bg-muted/50 px-4 py-4 text-center text-base leading-6 text-muted-foreground dark:bg-muted/20">Nenhum material publicado até o momento. Materiais liberados para a sua conta também ficam na <Link href="/dashboard/biblioteca" className="inline-flex min-h-11 items-center font-bold text-primary hover:text-[#8F0E15] hover:underline">biblioteca</Link>.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {materials.map(m => (
                        <a
                          key={m.id}
                          href={m.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-4 rounded-lg border border-border dark:border-border hover:border-primary dark:hover:border-brand-500 bg-muted/60 dark:bg-muted/60 transition flex items-start gap-3 group"
                        >
                          <div className="p-2 rounded-lg border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300 mt-0.5">
                            <FileText size={16} />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <p className="break-words font-bold text-base text-foreground transition group-hover:text-primary dark:text-foreground">{m.title}<span className="sr-only"> (abre em nova aba)</span></p>
                            {m.description && <p className="text-base text-muted-foreground line-clamp-2">{m.description}</p>}
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

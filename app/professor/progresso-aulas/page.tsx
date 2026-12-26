"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, AlertTriangle, CheckCircle2, Mic, Clock, Filter, Volume2, MessageSquare, Search, Users, Activity, RotateCcw, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { submissionStatusLabel } from "@/lib/status-labels";
import { AudioRecorder } from "@/components/audio-recorder";
import { SignedAudio } from "@/components/signed-audio";

export default function ProfessorProgressSpeakingPage() {
  const searchParams = useSearchParams();
  const offerId = searchParams.get("offerId");
  const classId = searchParams.get("classId");
  const contextQuery = offerId || classId ? `?${new URLSearchParams({ ...(offerId ? { offerId } : {}), ...(classId ? { classId } : {}) }).toString()}` : "";
  const [data, setData] = useState<{ students: any[]; lessonProgress: any[]; activityProgress: any[]; speakingAttempts?: any[]; interventions?: any[]; context?: { kind: string; offerId: number | null; classId: number | null; courseId: number | null } | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [scoreVal, setScoreVal] = useState<number | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackAudio, setFeedbackAudio] = useState<File | null>(null);
  const [requestRevision, setRequestRevision] = useState(false);
  const [savingEvaluation, setSavingEvaluation] = useState(false);
  const [feedbackFilter, setFeedbackFilter] = useState<"all" | "pending" | "reviewed">("all");
  const [dateSort, setDateSort] = useState<"newest" | "oldest">("newest");
  const [studentQuery, setStudentQuery] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage(null);
      const res = await fetch(`/api/professor/progress-speaking${contextQuery}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Erro HTTP ${res.status}: falha ao carregar progresso`);
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      console.error("Error loading progress & speaking:", err);
      const msg = err?.message || "Não foi possível carregar os dados de progresso.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [contextQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const renewAudioUrl = async (find: (json: any) => string | null | undefined): Promise<string | null> => {
    const res = await fetch(`/api/professor/progress-speaking${contextQuery}`, { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    setData(json);
    return find(json) || null;
  };

  const handleEvaluate = async (activityProgressId: string) => {
    if (savingEvaluation) return;
    try {
      const payload = new FormData();
      payload.append("activityProgressId", activityProgressId);
      if (selectedAttemptId) payload.append("attemptId", selectedAttemptId);
      if (scoreVal !== null && (!Number.isFinite(scoreVal) || scoreVal < 0 || scoreVal > 100)) { toast.error("Informe uma nota entre 0 e 100, ou deixe a nota em branco para salvar só o feedback."); return; }
      setSavingEvaluation(true);
      if (scoreVal !== null) payload.append("score", String(scoreVal));
      payload.append("teacherFeedback", feedbackText);
      if (requestRevision) payload.append("requestRevision", "true");
      if (feedbackAudio) payload.append("teacherAudio", feedbackAudio);
      if (offerId) payload.append("offerId", offerId);
      if (classId) payload.append("classId", classId);

      const res = await fetch("/api/professor/progress-speaking", {
        method: "POST",
        body: payload
      });

      if (!res.ok) throw new Error("Erro ao salvar avaliação");
      toast.success(requestRevision ? "Nova tentativa solicitada com orientação ao estudante." : "Avaliação salva com sucesso pelo professor!");
      setEvaluatingId(null);
      setFeedbackAudio(null);
      setRequestRevision(false);

      const refreshRes = await fetch(`/api/professor/progress-speaking${contextQuery}`, { cache: "no-store" });
      if (refreshRes.ok) {
        const json = await refreshRes.json();
        setData(json);
      }
    } catch (err) {
      console.error(err);
      toast.error("Falha ao salvar a avaliação.");
    } finally {
      setSavingEvaluation(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/60 p-4 dark:bg-background sm:p-12" aria-busy="true">
        <div className="surface-card h-64 animate-pulse flex w-full max-w-3xl items-center justify-center rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card">
          <p className="sr-only" role="status">Carregando painel de progresso...</p>
          <div className="w-full space-y-4 px-8" aria-hidden="true"><div className="h-5 w-2/5 rounded bg-muted/50" /><div className="h-4 w-full rounded bg-muted/50" /><div className="h-4 w-4/5 rounded bg-muted/50" /></div>
        </div>
      </div>
    );
  }

  if (errorMessage && !data) {
    return (
      <div className="min-h-screen bg-muted/60 px-4 py-16 dark:bg-background sm:px-6 lg:px-8">
        <div className="max-w-xl mx-auto rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card p-8 rounded-lg border border-primary/25 bg-muted/60 dark:bg-background text-center space-y-4 shadow-sm">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-lg bg-primary/10 text-primary mx-auto font-bold text-xl">
            <AlertTriangle size={28} aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-black text-foreground">Falha ao carregar progresso</h2>
          <p className="break-words text-base leading-6 text-muted-foreground">{errorMessage}</p>
          <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
            <Link href="/professor" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">
              Voltar ao Painel
            </Link>
            <button
              onClick={() => loadData()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2"
            >
              Tentar Novamente
            </button>
          </div>
        </div>
      </div>
    );
  }

  const students = data?.students || [];
  const lessonProgress = data?.lessonProgress || [];
  const activityProgress = data?.activityProgress || [];
  const speakingSubmissions = activityProgress.filter(ap => ap.activity?.type === "speaking" || ap.audioResponseUrl);
  const speakingAttempts = data?.speakingAttempts || [];
  const interventions = data?.interventions || [];
  const filteredStudents = students.filter((student) => `${student.name || ""} ${student.email || ""}`.toLowerCase().includes(studentQuery.trim().toLowerCase()));
  const completedLessons = lessonProgress.filter((item) => item.completed === 1).length;
  const lessonCoverage = students.length > 0 ? Math.round((completedLessons / Math.max(lessonProgress.length, 1)) * 100) : 0;
  const pendingFeedbackCount = speakingSubmissions.filter((submission) => !submission.teacherFeedback && !submission.teacherAudioFeedbackUrl).length;

  const filteredSpeakingSubmissions = [...speakingSubmissions]
    .filter((sub) => {
      const needsFeedback = !sub.teacherFeedback && !sub.teacherAudioFeedbackUrl;
      return feedbackFilter === "all" || (feedbackFilter === "pending" ? needsFeedback : !needsFeedback);
    })
    .sort((a, b) => {
      const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return dateSort === "newest" ? timeB - timeA : timeA - timeB;
    });

  return (
    <main className="min-h-screen bg-muted/60 px-4 py-8 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8">
      <div className="page-container space-y-8">
        <header className="dashboard-hero flex flex-col justify-between gap-4 rounded-lg p-5 sm:p-7 md:flex-row md:items-center">
          <div>
            <Link href="/professor" className="mb-2 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary hover:text-[#8F0E15] hover:underline">
              <ArrowLeft size={16} aria-hidden="true" /> Voltar ao Painel do Professor
            </Link>
            <h1 className="flex items-center gap-3 text-2xl font-black tracking-tight text-foreground dark:text-foreground sm:text-3xl">
              <Mic className="text-primary" size={32} aria-hidden="true" />
              Progresso das aulas e speaking
            </h1>
            <p className="mt-2 max-w-3xl text-base leading-6 text-muted-foreground dark:text-muted-foreground">
              Acompanhe o andamento das aulas e avalie as gravações de áudio enviadas pelos alunos, com meu retorno sobre cada gravação.
            </p>
            {data?.context?.offerId ? (
              <p className="mt-3 inline-flex rounded-lg border border-primary/25 bg-primary/5 px-3 py-1 text-base font-bold text-primary dark:border-brand-900/50 dark:bg-brand-950/30 dark:text-brand-200">
                Contexto da oferta #{data.context.offerId}{data.context.classId ? ` · turma #${data.context.classId}` : ""}
              </p>
            ) : classId ? (
              <p className="mt-3 inline-flex rounded-lg border border-border bg-muted px-3 py-1 text-base font-bold text-muted-foreground dark:text-muted-foreground">Contexto da turma #{classId}</p>
            ) : null}
          </div>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumo do progresso">
          <div className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card rounded-lg p-4"><div className="flex items-center gap-2 text-base font-bold uppercase tracking-wide text-muted-foreground dark:text-muted-foreground"><Users size={15} aria-hidden="true" className="text-primary" /> Alunos acompanhados</div><p className="mt-2 text-2xl font-black text-foreground dark:text-foreground">{students.length}</p></div>
          <div className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card rounded-lg p-4"><div className="flex items-center gap-2 text-base font-bold uppercase tracking-wide text-muted-foreground dark:text-muted-foreground"><CheckCircle2 size={15} aria-hidden="true" className="text-success-600" /> Aulas concluídas</div><p className="mt-2 text-2xl font-black text-foreground dark:text-foreground">{completedLessons}</p></div>
          <div className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card rounded-lg p-4"><div className="flex items-center gap-2 text-base font-bold uppercase tracking-wide text-muted-foreground dark:text-muted-foreground"><MessageSquare size={15} aria-hidden="true" className="text-warn-600" /> Feedbacks pendentes</div><p className="mt-2 text-2xl font-black text-foreground dark:text-foreground">{pendingFeedbackCount}</p></div>
          <div className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card rounded-lg p-4"><div className="flex items-center gap-2 text-base font-bold uppercase tracking-wide text-muted-foreground dark:text-muted-foreground"><Activity size={15} className="text-brand-600" /> Cobertura registrada</div><p className="mt-2 text-2xl font-black text-foreground dark:text-foreground">{lessonCoverage}%</p></div>
        </section>

        <section className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card space-y-4 p-5 sm:p-6" aria-labelledby="interventions-title" aria-live="polite">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 id="interventions-title" className="flex items-center gap-2 text-xl font-black text-foreground dark:text-foreground"><ListChecks className="text-primary" size={23} /> Fila de intervenções pedagógicas</h2>
              <p className="mt-1 max-w-3xl text-base leading-6 text-muted-foreground dark:text-muted-foreground">A fila destaca somente ações apoiadas por evidências registradas: devolutivas pendentes e novas tentativas já orientadas. Ela não usa ranking nem estima o desempenho do estudante.</p>
            </div>
            <span className="self-start rounded-lg bg-primary/5 px-3 py-1 text-base font-bold text-primary dark:bg-primary/15 dark:text-brand-200">{interventions.length} {interventions.length === 1 ? "ação" : "ações"}</span>
          </div>
          {interventions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-5 text-base leading-6 text-muted-foreground dark:text-muted-foreground"><strong className="text-foreground">Nenhuma intervenção pedagógica pendente no escopo atual.</strong> Novas gravações e pedidos de revisão aparecerão aqui quando houver uma ação docente clara.</div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {interventions.map((item: any) => (
                <a key={item.id} href={`#activity-progress-${item.activityProgressId}`} className="rounded-lg border border-border/70 bg-muted/50 p-4 text-left transition hover:border-primary/25 hover:bg-primary/5 focus:outline-none focus:ring-2 focus:ring-brand-500 dark:hover:bg-brand-950/20">
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className={`rounded-lg px-2.5 py-1 text-base font-black uppercase tracking-wide ${item.priority === "ação agora" ? "border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300 dark:bg-brand-950 dark:text-brand-200" : "bg-warn-100 text-warn-800 dark:bg-warn-950 dark:text-warn-200"}`}>{item.priority}</span><span className="text-base font-bold text-muted-foreground dark:text-muted-foreground">{item.actionLabel}</span></div>
                  <p className="mt-3 break-words text-base font-bold text-foreground dark:text-foreground">{item.studentName} · {item.activityTitle}</p>
                  <p className="mt-1 break-words text-base leading-6 text-muted-foreground dark:text-muted-foreground">{item.reason}</p>
                </a>
              ))}
            </div>
          )}
        </section>

        {/* Seção 1: Progresso de Aulas por Aluno */}
        <div className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card space-y-6 p-5 sm:p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <h2 className="flex items-center gap-2 text-xl font-black text-foreground dark:text-foreground"><CheckCircle2 className="text-primary" size={24} /> Progresso Geral de Aulas dos Alunos</h2>
            <div className="relative w-full md:max-w-xs"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground dark:text-muted-foreground" size={16} /><input value={studentQuery} onChange={(event) => setStudentQuery(event.target.value)} placeholder="Filtrar aluno..." className="field-control min-h-11 w-full pl-9 text-base" aria-label="Filtrar alunos por nome ou e-mail" /></div>
          </div>

          {students.length === 0 ? (
            <div className="empty-state p-6 sm:p-8"><h3 className="text-lg font-black text-foreground">Nenhum aluno vinculado no momento</h3><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">Nenhum aluno está vinculado ao seu escopo atual. Confira as turmas ou as solicitações de alunos para ver quem aguarda aprovação.</p><div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row"><Link href="/professor/alunos" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Ver alunos e solicitações</Link><Link href="/professor/turmas-internas" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Turmas internas</Link></div></div>
          ) : filteredStudents.length === 0 ? (
            <div className="empty-state p-6 sm:p-8"><h3 className="text-lg font-black text-foreground">Nenhum aluno para este filtro</h3><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">Nenhum nome ou e-mail corresponde à busca. Limpe o filtro para ver todos os alunos vinculados.</p><button type="button" onClick={() => setStudentQuery("")} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Limpar filtro</button></div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredStudents.map((student) => {
                const studentLessons = lessonProgress.filter(lp => lp.userId === student.id && lp.completed === 1);
                const studentTotalLessons = lessonProgress.filter(lp => lp.userId === student.id).length;
                const studentProgress = studentTotalLessons > 0 ? Math.round((studentLessons.length / studentTotalLessons) * 100) : 0;
                return (
                  <div key={student.id} className="rounded-lg border border-border/70 bg-muted/50 p-5 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300 flex items-center justify-center font-bold">
                        {student.name ? student.name.charAt(0).toUpperCase() : "A"}
                      </div>
                      <div className="min-w-0">
                        <h3 className="break-words font-bold text-foreground dark:text-foreground">{student.name || "Aluno"}</h3>
                        <p className="break-all text-base text-muted-foreground dark:text-muted-foreground">{student.email}</p>
                      </div>
                    </div>
                    <div className="space-y-2 border-t border-border/70 pt-3 text-base">
                      <div className="flex items-center justify-between"><span className="font-medium text-muted-foreground dark:text-muted-foreground">Aulas concluídas</span><span className="font-bold text-primary">{studentLessons.length}/{studentTotalLessons || "—"}</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-border" role="progressbar" aria-valuenow={studentProgress} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso de ${student.name || "aluno"}`}><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${studentProgress}%` }} /></div>
                      <p className="text-right text-base font-bold text-muted-foreground dark:text-muted-foreground">{studentProgress}% de progresso registrado</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Seção 2: Submissões de Speaking & Feedback do Professor */}
        <div className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card space-y-6 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-xl font-black text-foreground dark:text-foreground">
            <MessageSquare className="text-primary" size={24} />
            Gravações de speaking e feedback
          </h2>
          <div className="flex flex-col gap-3 rounded-lg border border-border/70 bg-muted/50 p-3 sm:flex-row sm:items-center">
            <label className="flex w-full flex-col items-start gap-2 text-base font-bold text-muted-foreground dark:text-muted-foreground sm:w-auto sm:flex-row sm:items-center"><Filter size={14} className="text-primary" /> Status do feedback
              <select value={feedbackFilter} onChange={(e) => setFeedbackFilter(e.target.value as typeof feedbackFilter)} className="field-control min-h-11 w-full rounded-lg border border-border bg-card px-3 py-2 text-base font-semibold text-foreground dark:text-foreground sm:w-auto">
                <option value="all">Todas</option><option value="pending">Aguardando feedback</option><option value="reviewed">Já avaliadas</option>
              </select>
            </label>
            <label className="flex w-full flex-col items-start gap-2 text-base font-bold text-muted-foreground dark:text-muted-foreground sm:w-auto sm:flex-row sm:items-center"><Clock size={14} className="text-primary" /> Ordenar por data
              <select value={dateSort} onChange={(e) => setDateSort(e.target.value as typeof dateSort)} className="field-control min-h-11 w-full rounded-lg border border-border bg-card px-3 py-2 text-base font-semibold text-foreground dark:text-foreground sm:w-auto">
                <option value="newest">Mais recentes</option><option value="oldest">Mais antigas</option>
              </select>
            </label>
            <span className="ml-auto self-center rounded-lg bg-warn-100 px-3 py-1 text-base font-bold text-warn-800 dark:bg-warn-950 dark:text-warn-200">{speakingSubmissions.filter((submission) => !submission.teacherFeedback && !submission.teacherAudioFeedbackUrl).length} aguardando</span>
          </div>

          {filteredSpeakingSubmissions.length === 0 ? (
            <div className="empty-state p-6 text-center sm:p-10">
              <Mic className="mx-auto mb-3 text-muted-foreground dark:text-muted-foreground" size={36} aria-hidden="true" />
              <h3 className="text-lg font-black text-foreground">{speakingSubmissions.length === 0 ? "Nenhuma gravação de speaking enviada ainda" : "Nenhuma gravação neste filtro"}</h3>
              <p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">{speakingSubmissions.length === 0 ? "Quando um aluno enviar uma gravação de speaking, ela aparece aqui para ouvir e avaliar. Para cobrar uma atividade, veja suas tarefas." : "Troque o status do feedback acima para ver as outras gravações."}</p>
              {speakingSubmissions.length === 0 && <Link href="/professor/tarefas" className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Ver tarefas</Link>}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSpeakingSubmissions.map((sub) => {
                const student = students.find(s => s.id === sub.userId);
                const needsFeedback = !sub.teacherFeedback && !sub.teacherAudioFeedbackUrl;
                const attempts = speakingAttempts.filter((attempt) => attempt.userId === sub.userId && attempt.activityId === sub.activityId);
                return (
                  <div id={`activity-progress-${sub.id}`} key={sub.id} className={`scroll-mt-6 rounded-lg border p-5 sm:p-6 space-y-4 ${needsFeedback ? "border-warn-300 bg-warn-50/50 ring-1 ring-warn-200 dark:border-warn-900 dark:bg-warn-950/30 dark:ring-warn-900" : "border-border/70 bg-muted/50"}`}>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="break-words px-2.5 py-0.5 rounded-lg text-base font-bold border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300">
                            {sub.activity?.title || "Atividade de Speaking"}
                          </span>
                          <span className="break-all text-base font-medium text-muted-foreground dark:text-muted-foreground">
                            Aluno: {student?.name || student?.email || "Aluno sem identificação"}
                          </span>
                          {needsFeedback && <span className="px-2 py-0.5 rounded-lg bg-warn-200 text-warn-900 text-base font-bold uppercase">Aguardando feedback</span>}
                          {sub.status === "in_progress" && (sub.teacherFeedback || sub.teacherAudioFeedbackUrl) && <span className="px-2 py-0.5 rounded-lg bg-brand-50 text-stone-800 dark:bg-stone-900 dark:text-brand-100 text-base font-bold uppercase">Nova tentativa solicitada</span>}
                        </div>
                        <p className="text-base font-semibold text-foreground dark:text-foreground">
                          Status: <span className="text-primary">{submissionStatusLabel(sub.status)}</span> {sub.score !== null && sub.score !== undefined ? `• Nota: ${sub.score}/100` : "• Sem nota"}
                        </p>
                      </div>
                      {sub.audioResponseUrl && (
                        <div className="w-full md:w-64"><SignedAudio src={sub.audioResponseUrl} label={`Gravação de ${student?.name || "aluno"} em ${sub.activity?.title || "atividade de speaking"}`} onRenew={() => renewAudioUrl((json) => json.activityProgress?.find((item: any) => item.id === sub.id)?.audioResponseUrl)} /></div>
                      )}
                    </div>

                    {attempts.length > 0 && (
                      <div className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card space-y-2 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-base font-bold uppercase tracking-wide text-primary">Histórico de tentativas ({attempts.length})</p>
                          <span className="text-base text-muted-foreground dark:text-muted-foreground">A mais recente aparece primeiro</span>
                        </div>
                        {attempts.map((attempt: any) => (
                          <div key={attempt.id} className="flex flex-col gap-3 rounded-lg border border-primary/25 bg-muted/60 dark:bg-background p-3 md:flex-row md:items-center">
                            <div className="flex-1">
                              <p className="text-base font-bold text-foreground dark:text-foreground">Tentativa #{attempt.attemptNumber}{attempt.id === attempts[0]?.id ? (sub.score !== null && sub.score !== undefined ? ` · Nota: ${sub.score}/100` : attempt.teacherFeedback ? " · Feedback sem nota" : " · Aguardando nota") : " · Tentativa anterior"}</p>
                              <p className="text-base text-muted-foreground dark:text-muted-foreground">{attempt.submittedAt ? new Date(attempt.submittedAt).toLocaleString("pt-BR") : "Data não informada"}</p>
                            </div>
                            {attempt.audioResponseUrl && <div className="w-full md:w-56"><SignedAudio src={attempt.audioResponseUrl} label={`Gravação da tentativa ${attempt.attemptNumber}`} onRenew={() => renewAudioUrl((json) => json.speakingAttempts?.find((item: any) => item.id === attempt.id)?.audioResponseUrl)} /></div>}
                            <Button size="sm" variant="outline" onClick={() => { setSelectedAttemptId(attempt.id); setEvaluatingId(sub.id); setScoreVal(sub.score ?? null); setFeedbackText(attempt.teacherFeedback || sub.teacherFeedback || ""); setFeedbackAudio(null); setRequestRevision(sub.status === "in_progress"); }} className="min-h-11 text-base">Avaliar esta</Button>
                          </div>
                        ))}
                      </div>
                    )}

                    {sub.teacherFeedback && (
                      <div className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card p-4 text-base text-foreground dark:text-foreground">
                        <p className="font-bold text-primary mb-1">Feedback Registrado pelo Professor:</p>
                        <p className="whitespace-pre-wrap break-words">{sub.teacherFeedback}</p>
                        {sub.teacherAudioFeedbackUrl && <div className="mt-3"><SignedAudio src={sub.teacherAudioFeedbackUrl} label="Feedback em áudio do professor" onRenew={() => renewAudioUrl((json) => json.activityProgress?.find((item: any) => item.id === sub.id)?.teacherAudioFeedbackUrl)} /></div>}
                      </div>
                    )}

                    {evaluatingId === sub.id ? (
                      <form onSubmit={(event) => { event.preventDefault(); void handleEvaluate(sub.id); }} className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card space-y-4 p-4">
                        <h4 className="text-base font-bold text-foreground dark:text-foreground">Avaliar e Fornecer Feedback</h4>
                        <div>
                          <label htmlFor={`score-${sub.id}`} className="mb-1 block text-base font-semibold text-foreground dark:text-foreground">Nota (0 a 100, opcional — em branco salva só o feedback, sem nota)</label>
                          <input
                            id={`score-${sub.id}`}
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={100}
                            value={scoreVal ?? ""}
                            onChange={(e) => setScoreVal(e.target.value === "" ? null : Number(e.target.value))}
                            className="field-control w-32 text-base"
                          />
                        </div>
                        <div>
                          <label htmlFor={`feedback-${sub.id}`} className="mb-1 block text-base font-semibold text-foreground dark:text-foreground">Comentário do Professor</label>
                          <textarea
                            id={`feedback-${sub.id}`}
                            rows={2}
                            value={feedbackText}
                            onChange={(e) => setFeedbackText(e.target.value)}
                            placeholder="Comentários sobre pronúncia, entonação e fluência..."
                            className="field-control w-full text-base"
                          />
                        </div>
                        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-brand-100 bg-brand-50/60 p-3 text-base text-stone-900 dark:border-stone-800 dark:bg-stone-900/30 dark:text-brand-50">
                          <input type="checkbox" checked={requestRevision} onChange={(event) => setRequestRevision(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 rounded border-brand-400 text-primary focus:ring-brand-500" />
                          <span><strong className="flex items-center gap-1.5"><RotateCcw size={15} /> Solicitar nova tentativa</strong><span className="mt-1 block text-base leading-5">Mantenha a devolutiva objetiva e indique o que o estudante deve revisar antes de regravar. A tentativa anterior não será apagada.</span></span>
                        </label>
                        <div className="rounded-lg border border-dashed border-primary/25 bg-muted/60 dark:bg-background p-3">
                          <p className="mb-2 flex items-center gap-2 text-base font-semibold text-foreground dark:text-foreground"><Volume2 size={16} className="text-primary" aria-hidden="true" /> Comentário em áudio (opcional)</p>
                          <AudioRecorder onFileChange={setFeedbackAudio} recordLabel="Gravar feedback em áudio" notice="Grave, ouça a prévia e só salve a avaliação quando estiver bom. O áudio vai para o aluno como feedback." />
                          <label htmlFor={`feedback-audio-${sub.id}`} className="mb-2 mt-4 block text-base font-semibold text-foreground dark:text-foreground">Ou envie um arquivo de áudio</label>
                          <input id={`feedback-audio-${sub.id}`} type="file" accept="audio/webm,audio/ogg,audio/mpeg,audio/wav,audio/mp4,.webm,.ogg,.mp3,.wav,.mp4,.m4a" onChange={(event) => setFeedbackAudio(event.target.files?.[0] || null)} className="block w-full text-base text-muted-foreground dark:text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:min-h-11 file:py-2.5 file:text-base file:font-bold file:text-white" />
                          {feedbackAudio && <p className="mt-2 break-all text-base text-success-700 dark:text-success-300">Arquivo pronto: {feedbackAudio.name}</p>}
                        </div>
                        <div className="flex flex-wrap gap-3">
                          <Button
                            type="submit"
                            disabled={savingEvaluation}
                            aria-busy={savingEvaluation}
                            className="min-h-11 w-full text-base font-bold sm:w-auto"
                          >
                            {savingEvaluation ? "Salvando…" : requestRevision ? "Salvar e solicitar nova tentativa" : "Salvar Avaliação"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={savingEvaluation}
                            onClick={() => setEvaluatingId(null)}
                            className="min-h-11 text-base"
                          >
                            Cancelar
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          onClick={() => { setEvaluatingId(sub.id); setSelectedAttemptId(attempts[0]?.id || null); setScoreVal(sub.score ?? null); setFeedbackText(sub.teacherFeedback || attempts[0]?.teacherFeedback || ""); setFeedbackAudio(null); setRequestRevision(sub.status === "in_progress"); }}
                          className="min-h-11 w-full text-base font-bold sm:w-auto"
                        >
                          Avaliar Submissão
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

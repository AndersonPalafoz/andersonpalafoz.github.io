"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, Mic, Play, CheckCircle2, Star, Send, Loader2, Award, User } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/hooks/useAuth";

interface Submission {
  id: number;
  userId: number;
  studentName: string;
  studentEmail: string;
  activityId: number;
  activityTitle: string;
  audioUrl: string;
  transcript: string;
  feedback: string;
  score: number;
  status: string;
  updatedAt: string;
}

export default function ProfessorSpeakingEvalPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [gradingId, setGradingId] = useState<number | null>(null);
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<number, string>>({});
  const [scoreDrafts, setScoreDrafts] = useState<Record<number, string>>({});

  const loadSubmissions = useCallback(async (signal?: AbortSignal) => {
    try {
      if (signal?.aborted) return;
      setLoading(true);
      const res = await fetch("/api/speaking", { cache: "no-store", signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao carregar submissões de speaking.");
      if (!signal?.aborted) setSubmissions(data.submissions || []);
    } catch (err) {
      if (!signal?.aborted) toast.error(err instanceof Error ? err.message : "Erro ao carregar gravações.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !["professor", "admin", "super_admin"].includes(user.role || "")) {
      window.location.href = "/";
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => { void loadSubmissions(controller.signal); }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [authLoading, user, loadSubmissions]);

  const handleGrade = async (progressId: number) => {
    const feedback = (feedbackDrafts[progressId] || "").trim();
    const submission = submissions.find((item) => item.id === progressId);
    const rawScore = (scoreDrafts[progressId] ?? (submission?.score != null ? String(submission.score) : "")).trim();
    const score = rawScore === "" ? null : Number(rawScore);
    if (!feedback) {
      toast.error("Escreva um feedback pedagógico antes de avaliar.");
      return;
    }
    if (score === null || Number.isNaN(score) || score < 0 || score > 100) {
      toast.error("Informe a nota de 0 a 100 antes de salvar.");
      return;
    }

    setGradingId(progressId);
    try {
      const res = await fetch("/api/speaking", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ progressId, feedback, score }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar avaliação.");

      toast.success("Avaliação de speaking salva com sucesso!");
      setSubmissions((prev) =>
        prev.map((s) => (s.id === progressId ? { ...s, feedback, score, status: "graded" } : s))
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao avaliar gravação.");
    } finally {
      setGradingId(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/60 dark:bg-background">
        <Loader2 className="animate-spin text-primary" size={36} aria-label="Carregando gravações" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/60 pb-16 text-foreground dark:bg-background dark:text-foreground">
      <header className="border-b border-border bg-white dark:border-border dark:bg-card">
        <div className="page-container py-8">
          <Link href="/professor" className="inline-flex items-center gap-2 text-sm font-bold text-muted-foreground dark:text-muted-foreground hover:text-primary">
            <ArrowLeft size={16} aria-hidden="true" /> Voltar ao Painel
          </Link>
          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="section-kicker">
                <Mic size={15} aria-hidden="true" /> Pronúncia e oralidade
              </span>
              <h1 className="mt-2 text-3xl font-black tracking-tight text-foreground dark:text-foreground sm:text-4xl">Gravações de speaking dos alunos</h1>
              <p className="mt-1.5 text-sm text-muted-foreground dark:text-muted-foreground">Ouça áudios enviados nas aulas, confira a transcrição e atribua notas e feedback oficial.</p>
            </div>
          </div>
        </div>
      </header>

      <main className="page-container mt-8 space-y-6">
        {submissions.length === 0 ? (
          <div className="empty-state p-12">
            <Mic className="mx-auto text-muted-foreground dark:text-muted-foreground/40" size={48} />
            <h2 className="mt-4 text-lg font-bold text-foreground dark:text-foreground">Nenhuma gravação de speaking enviada</h2>
            <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground">Assim que os alunos gravarem áudios nas atividades de speaking, eles aparecerão aqui para avaliação.</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {submissions.map((sub) => (
              <article key={sub.id} className="rounded-3xl border border-border bg-white dark:border-border dark:bg-card p-6 shadow-sm text-card-foreground">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between border-b border-border/60 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-3 py-1 text-xs font-bold text-primary dark:border-border dark:bg-card dark:text-brand-300">
                        <User size={13} aria-hidden="true" /> {sub.studentName}
                      </span>
                      <span className="text-xs text-muted-foreground dark:text-muted-foreground">({sub.studentEmail})</span>
                    </div>
                    <h2 className="mt-2 text-lg font-black text-foreground dark:text-foreground">{sub.activityTitle}</h2>
                    <time className="text-xs text-muted-foreground dark:text-muted-foreground">Enviado em: {new Date(sub.updatedAt).toLocaleString("pt-BR")}</time>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider ${
                      sub.status === "graded" ? "border border-border bg-muted text-success-700 dark:border-border dark:bg-card dark:text-success-300" : "border border-border bg-muted text-warn-700 dark:border-border dark:bg-card dark:text-warn-300"
                    }`}>
                      {sub.status === "graded" ? "Avaliado" : "Pendente de Avaliação"}
                    </span>
                  </div>
                </div>

                <div className="mt-5 space-y-4">
                  {/* Player de Áudio */}
                  <div className="rounded-2xl border border-border bg-muted/60 dark:border-border dark:bg-background p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground dark:text-muted-foreground mb-2">Áudio do Aluno</p>
                    <audio controls className="w-full" src={sub.audioUrl}>
                      Seu navegador não suporta reprodução de áudio.
                    </audio>
                  </div>

                  {sub.transcript && (
                    <div className="rounded-2xl border border-border/60 bg-muted dark:bg-background p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground dark:text-muted-foreground mb-1">Transcrição / Texto de Apoio</p>
                      <p className="text-sm italic text-foreground dark:text-foreground">&ldquo;{sub.transcript}&rdquo;</p>
                    </div>
                  )}

                  {/* Feedback anterior ou formulário de avaliação */}
                  <div className="rounded-2xl border border-border bg-white dark:border-border dark:bg-card p-4 space-y-3">
                    <h3 className="text-xs font-black uppercase tracking-widest text-primary">Avaliação do Professor</h3>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="w-full sm:w-48">
                        <label className="text-xs font-bold text-muted-foreground dark:text-muted-foreground block mb-1">Nota (0 - 100)</label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={scoreDrafts[sub.id] ?? (sub.score != null ? String(sub.score) : "")}
                          placeholder="0–100"
                          onChange={(e) => setScoreDrafts({ ...scoreDrafts, [sub.id]: e.target.value })}
                          className="h-10 w-full rounded-xl border border-border bg-muted/60 dark:border-border dark:bg-background px-3 text-sm font-bold text-foreground dark:text-foreground outline-none focus:border-primary"
                        />
                      </div>
                      <div className="flex-1">
                        <label className="text-xs font-bold text-muted-foreground dark:text-muted-foreground block mb-1">Feedback Pedagógico</label>
                        <textarea
                          rows={2}
                          value={feedbackDrafts[sub.id] ?? sub.feedback ?? ""}
                          onChange={(e) => setFeedbackDrafts({ ...feedbackDrafts, [sub.id]: e.target.value })}
                          placeholder="Ex: Excelente entonação e clareza na pronúncia. Continue praticando as vogais..."
                          className="w-full rounded-xl border border-border bg-muted/60 dark:border-border dark:bg-background px-3 py-2 text-sm text-foreground dark:text-foreground outline-none focus:border-primary"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => void handleGrade(sub.id)}
                        disabled={gradingId === sub.id}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary/90 disabled:opacity-60"
                      >
                        <Send size={15} aria-hidden="true" />
                        {gradingId === sub.id ? "Salvando..." : "Salvar Avaliação"}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

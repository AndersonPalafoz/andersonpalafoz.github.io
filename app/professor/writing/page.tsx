"use client";

import { useEffect, useState } from "react";
import { Loader2, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  emptyWritingRubric,
  WRITING_RUBRIC_CRITERIA,
  WRITING_RUBRIC_LEVELS,
  writingStatusLabel,
  type WritingAttemptStatus,
  type WritingRubric,
} from "@/lib/writing";

type QueueRow = {
  attempt: {
    id: number;
    attemptNumber: number;
    status: WritingAttemptStatus;
    bodyText: string;
    wordCount: number;
    teacherFeedback: string | null;
    rubric: WritingRubric | null;
    score: number | null;
    submittedAt: string | null;
  };
  studentName: string | null;
  studentEmail: string;
  activityTitle: string;
  courseTitle: string;
};

/**
 * Fila de correções de Writing do professor: feedback livre, rubrica molde
 * de 5 níveis (não avaliado é válido), nota opcional em branco = sem nota
 * e pedido de reescrita versionada.
 */
export default function ProfessorWritingPage() {
  const [queue, setQueue] = useState<QueueRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, { feedback: string; rubric: WritingRubric; score: string; rewrite: boolean }>>({});
  const [savingId, setSavingId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/professor/writing", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      // Erro NÃO é fila vazia: mostrar "nenhuma entrega" numa falha de
      // rede/servidor escondia correções pendentes do professor.
      if (!res.ok || !Array.isArray(json?.queue)) {
        throw new Error(json?.error || "Não foi possível carregar a fila de Writing.");
      }
      setQueue(json.queue);
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Não foi possível carregar a fila de Writing.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    // Fila vem da API após montar (sessão do professor); padrão das telas internas.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  const draftFor = (row: QueueRow) =>
    drafts[row.attempt.id] ?? {
      feedback: row.attempt.teacherFeedback ?? "",
      rubric: row.attempt.rubric ?? emptyWritingRubric(),
      score: row.attempt.score === null ? "" : String(row.attempt.score),
      rewrite: row.attempt.status === "rewrite_requested",
    };

  const update = (row: QueueRow, patch: Partial<ReturnType<typeof draftFor>>) => {
    setDrafts((current) => ({ ...current, [row.attempt.id]: { ...draftFor(row), ...patch } }));
  };

  const save = async (row: QueueRow) => {
    const draft = draftFor(row);
    setSavingId(row.attempt.id);
    try {
      const res = await fetch("/api/professor/writing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId: row.attempt.id,
          teacherFeedback: draft.feedback,
          rubric: draft.rubric,
          score: draft.score === "" ? null : Number(draft.score),
          requestRewrite: draft.rewrite,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Não foi possível salvar.");
      toast.success(draft.rewrite ? "Reescrita pedida ao aluno." : "Feedback salvo.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-black text-foreground">
          <PenLine size={24} aria-hidden /> Correções de Writing
        </h1>
        <p className="mt-1 text-base text-muted-foreground">
          Entregas aguardando correção primeiro. Rubrica de referência com 5 níveis: deixe “não avaliado”
          quando não quiser julgar um critério. Nota em branco significa sem nota — nunca vira zero.
        </p>
      </header>
      {loadError ? (
        <div role="alert" className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/5 p-6">
          <p className="text-base font-bold text-foreground">{loadError}</p>
          <p className="text-base text-muted-foreground">A fila não foi carregada — isto não significa que não haja entregas aguardando correção.</p>
          <Button type="button" onClick={() => void load()} disabled={loading} className="min-h-11 gap-2 text-base font-bold">
            {loading && <Loader2 size={16} className="animate-spin" aria-hidden />} Tentar de novo
          </Button>
        </div>
      ) : queue === null ? (
        <p className="flex items-center gap-2 text-base text-muted-foreground">
          <Loader2 size={18} className="animate-spin" aria-hidden /> Carregando fila…
        </p>
      ) : queue.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-base text-muted-foreground">
          Nenhuma entrega de Writing na fila.
        </p>
      ) : (
        queue.map((row) => {
          const draft = draftFor(row);
          return (
            <article key={row.attempt.id} className="surface-card space-y-4 rounded-lg p-5 sm:p-6">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <h2 className="text-lg font-black text-foreground">{row.activityTitle}</h2>
                  <p className="text-base text-muted-foreground">
                    {row.studentName || row.studentEmail} · {row.courseTitle} · versão {row.attempt.attemptNumber} · {row.attempt.wordCount} palavras
                  </p>
                </div>
                <span className="h-fit rounded-full bg-primary/10 px-3 py-1 text-base font-bold text-primary">
                  {writingStatusLabel[row.attempt.status]}
                </span>
              </div>
              <p lang="en" className="whitespace-pre-wrap rounded-lg bg-muted/50 p-4 text-base leading-7 text-foreground">
                {row.attempt.bodyText}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {WRITING_RUBRIC_CRITERIA.map(({ key, label }) => (
                  <label key={key} className="block text-base font-bold text-foreground">
                    {label}
                    <select
                      value={draft.rubric[key] === null ? "" : String(draft.rubric[key])}
                      onChange={(event) =>
                        update(row, {
                          rubric: { ...draft.rubric, [key]: event.target.value === "" ? null : Number(event.target.value) },
                        })
                      }
                      className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base text-foreground"
                    >
                      <option value="">Não avaliado</option>
                      {WRITING_RUBRIC_LEVELS.map(({ level, label: levelLabel }) => (
                        <option key={level} value={level}>{levelLabel}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label className="block text-base font-bold text-foreground">
                Feedback para o aluno
                <textarea
                  value={draft.feedback}
                  onChange={(event) => update(row, { feedback: event.target.value })}
                  rows={4}
                  className="mt-1 min-h-28 w-full rounded-lg border border-border bg-background p-4 text-base leading-7 text-foreground outline-none focus:border-primary"
                  placeholder="1 a 3 apontamentos por vez: o que funcionou e o próximo passo."
                />
              </label>
              <div className="flex flex-wrap items-end gap-4">
                <label className="block text-base font-bold text-foreground">
                  Nota (opcional, 0–100)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={draft.score}
                    onChange={(event) => update(row, { score: event.target.value })}
                    placeholder="Em branco = sem nota"
                    className="mt-1 min-h-11 w-48 rounded-lg border border-border bg-background px-3 text-base text-foreground"
                  />
                </label>
                <label className="flex min-h-11 items-center gap-3 text-base font-bold text-foreground">
                  <input
                    type="checkbox"
                    checked={draft.rewrite}
                    onChange={(event) => update(row, { rewrite: event.target.checked })}
                    className="h-5 w-5"
                  />
                  Pedir reescrita (nova versão)
                </label>
                <Button type="button" onClick={() => save(row)} disabled={savingId === row.attempt.id} className="min-h-11 gap-2 text-base font-bold">
                  {savingId === row.attempt.id && <Loader2 size={16} className="animate-spin" aria-hidden />}
                  Salvar feedback
                </Button>
              </div>
            </article>
          );
        })
      )}
    </main>
  );
}

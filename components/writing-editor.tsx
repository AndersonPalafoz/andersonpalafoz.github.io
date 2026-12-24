"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, PenLine, RotateCcw, Send, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  countWords,
  WRITING_RUBRIC_CRITERIA,
  writingStatusLabel,
  type WritingAttemptStatus,
  type WritingPromptConfig,
  type WritingRubric,
} from "@/lib/writing";

type Attempt = {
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

/**
 * Editor de Writing do aluno: enunciado/gênero/objetivo/faixa, contador,
 * autosave local (imediato) + servidor (debounce), entregar, histórico de
 * versões com feedback/rubrica e reescrita sem apagar a versão anterior.
 * Fonte ≥16px e alvos ≥44px (A14). LanguageTool só aparece se o servidor
 * ligar E o aluno consentir no envio; desligado, nada sai do site.
 */
export function WritingEditor({
  activityId,
  title,
  description,
}: {
  activityId: number;
  title: string;
  description?: string | null;
}) {
  const storageKey = `writing-draft-${activityId}`;
  const [text, setText] = useState("");
  const [prompt, setPrompt] = useState<WritingPromptConfig>({
    genre: null, objective: null, minWords: null, maxWords: null,
  });
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [saveState, setSaveState] = useState<"idle" | "local" | "server" | "error">("idle");
  const [submitting, setSubmitting] = useState(false);
  const [ltEnabled, setLtEnabled] = useState(false);
  const [ltConsent, setLtConsent] = useState(false);
  const [hints, setHints] = useState<Array<{ message: string; excerpt: string; suggestion: string | null }>>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [res, ltRes] = await Promise.all([
          fetch(`/api/writing/attempts?activityId=${activityId}`, { cache: "no-store" }),
          fetch("/api/writing/languagetool", { cache: "no-store" }),
        ]);
        if (ltRes.ok) {
          const lt = await ltRes.json();
          if (!cancelled) setLtEnabled(Boolean(lt.enabled));
        }
        if (!res.ok) return;
        const json = await res.json();
        if (cancelled) return;
        setPrompt(json.prompt);
        setAttempts(json.attempts ?? []);
        const local = window.localStorage.getItem(storageKey);
        // Rascunho mais recente vence: local (fechou a página) ou servidor.
        setText(local && local.length >= (json.draft?.bodyText?.length ?? 0) ? local : json.draft?.bodyText ?? local ?? "");
      } catch {
        const local = window.localStorage.getItem(storageKey);
        if (!cancelled && local) setText(local);
      } finally {
        loadedRef.current = true;
      }
    })();
    return () => { cancelled = true; };
  }, [activityId, storageKey]);

  const autosaveServer = useCallback((value: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/writing/attempts", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activityId, text: value }),
        });
        setSaveState(res.ok ? "server" : "error");
      } catch {
        setSaveState("error");
      }
    }, 1500);
  }, [activityId]);

  const onChange = (value: string) => {
    setText(value);
    try {
      window.localStorage.setItem(storageKey, value);
      setSaveState("local");
    } catch { /* armazenamento cheio: autosave do servidor continua */ }
    if (loadedRef.current) autosaveServer(value);
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/writing/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activityId, text }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Não foi possível entregar.");
      setAttempts((current) => [json.attempt, ...current]);
      setText("");
      window.localStorage.removeItem(storageKey);
      toast.success("Texto entregue. Aguardando correção do professor.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao entregar.");
    } finally {
      setSubmitting(false);
    }
  };

  const hearText = () => {
    if (!("speechSynthesis" in window) || !text.trim()) {
      toast.error("Escreva algo e use um navegador com leitura em voz alta.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.slice(0, 2000));
    utterance.lang = "en-US";
    window.speechSynthesis.speak(utterance);
  };

  const checkHints = async () => {
    try {
      const res = await fetch("/api/writing/languagetool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, consent: ltConsent }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Revisão automática indisponível.");
      setHints(json.hints ?? []);
      if (!json.hints?.length) toast.success("Nenhum apontamento automático neste trecho.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Revisão automática indisponível.");
    }
  };

  const words = countWords(text);
  const latest = attempts[0];
  const range = prompt.minWords || prompt.maxWords
    ? `${prompt.minWords ?? "—"} a ${prompt.maxWords ?? "—"} palavras`
    : null;

  return (
    <section aria-labelledby={`writing-title-${activityId}`} className="space-y-4 rounded-lg border border-primary/25 bg-primary/5 p-5 dark:border-primary/30 dark:bg-primary/10 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-white px-3 py-1 text-base font-bold uppercase tracking-wider text-primary shadow-xs dark:bg-black/20">Writing</span>
        <span className="text-base font-medium text-muted-foreground">Activate — uso real</span>
      </div>
      <h4 id={`writing-title-${activityId}`} className="flex items-center gap-2 text-base font-bold text-foreground">
        <PenLine size={18} aria-hidden /> {title}
      </h4>
      {description && <p className="whitespace-pre-wrap text-base leading-relaxed text-muted-foreground">{description}</p>}
      {(prompt.genre || prompt.objective || range) && (
        <ul className="space-y-1 text-base text-foreground">
          {prompt.genre && <li><strong>Gênero:</strong> {prompt.genre}</li>}
          {prompt.objective && <li><strong>Objetivo:</strong> {prompt.objective}</li>}
          {range && <li><strong>Tamanho:</strong> {range}</li>}
        </ul>
      )}
      {latest?.status === "rewrite_requested" && (
        <div role="status" className="rounded-xl border border-warn-300 bg-warn-50 p-4 text-base text-warn-950 dark:border-warn-800 dark:bg-warn-950/35 dark:text-warn-100">
          <p className="flex items-center gap-2 font-bold"><RotateCcw size={17} aria-hidden /> Reescrita pedida</p>
          <p className="mt-1">{latest.teacherFeedback}</p>
          <p className="mt-1 font-semibold">Escreva a nova versão abaixo; a anterior continua no histórico.</p>
        </div>
      )}
      <label htmlFor={`writing-text-${activityId}`} className="block text-base font-bold text-foreground">
        Seu texto em inglês
      </label>
      <textarea
        id={`writing-text-${activityId}`}
        lang="en"
        value={text}
        onChange={(event) => onChange(event.target.value)}
        rows={8}
        placeholder="Write your text here..."
        className="min-h-44 w-full rounded-lg border border-border bg-background p-4 text-base leading-7 text-foreground outline-none focus:border-primary"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-base text-muted-foreground" aria-live="polite">
        <span>{words} {words === 1 ? "palavra" : "palavras"}{range ? ` · meta: ${range}` : ""}</span>
        <span>
          {saveState === "server" && "Rascunho salvo no servidor"}
          {saveState === "local" && "Rascunho salvo neste aparelho…"}
          {saveState === "error" && "Sem conexão: rascunho guardado neste aparelho"}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={submit} disabled={submitting || words === 0} className="min-h-11 gap-2 text-base font-bold">
          {submitting ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Send size={16} aria-hidden />}
          Entregar para correção
        </Button>
        <Button type="button" variant="outline" onClick={hearText} disabled={words === 0} className="min-h-11 gap-2 text-base font-bold">
          <Volume2 size={16} aria-hidden /> Ouvir meu texto
        </Button>
      </div>
      {ltEnabled && (
        <div className="space-y-2 rounded-lg border border-border bg-background/70 p-4">
          <label className="flex min-h-11 items-start gap-3 text-base text-foreground">
            <input type="checkbox" checked={ltConsent} onChange={(event) => setLtConsent(event.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
            <span>Autorizo enviar este trecho ao LanguageTool (serviço externo gratuito) para apontamentos automáticos. Não é nota nem correção do professor.</span>
          </label>
          <Button type="button" variant="outline" onClick={checkHints} disabled={!ltConsent || words === 0} className="min-h-11 text-base font-bold">
            Revisão automática (até 3 apontamentos)
          </Button>
          {hints.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-base text-foreground">
              {hints.map((hint, index) => (
                <li key={index}>
                  {hint.excerpt && <strong>“{hint.excerpt}”</strong>} {hint.message}
                  {hint.suggestion && <> Sugestão: <strong>{hint.suggestion}</strong>.</>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {attempts.length > 0 && (
        <div className="space-y-3 border-t border-border pt-4">
          <h5 className="text-base font-bold text-foreground">Histórico de versões ({attempts.length})</h5>
          {attempts.map((attempt) => (
            <article key={attempt.id} className="space-y-2 rounded-xl border border-border bg-background/80 p-4">
              <p className="flex flex-wrap justify-between gap-2 text-base font-bold text-foreground">
                <span>Versão {attempt.attemptNumber} · {attempt.wordCount} palavras</span>
                <span>{writingStatusLabel[attempt.status]}</span>
              </p>
              <p lang="en" className="whitespace-pre-wrap text-base leading-7 text-foreground">{attempt.bodyText}</p>
              {attempt.teacherFeedback && attempt.status !== "rewrite_requested" && (
                <p className="text-base text-foreground"><strong>Feedback do professor:</strong> {attempt.teacherFeedback}</p>
              )}
              {attempt.rubric && (
                <ul className="grid gap-1 text-base text-muted-foreground sm:grid-cols-2">
                  {WRITING_RUBRIC_CRITERIA.map(({ key, label }) => (
                    <li key={key}>{label}: {attempt.rubric?.[key] ? `${attempt.rubric[key]} de 5` : "não avaliado"}</li>
                  ))}
                </ul>
              )}
              <p className="text-base font-semibold text-muted-foreground">
                {attempt.score === null ? "Sem nota numérica" : `Nota: ${attempt.score} de 100`}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

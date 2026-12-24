"use client";

import { useState } from "react";
import { WordLookup } from "@/components/word-lookup";
import type { ReadingGrade, StudentReadingActivity } from "@/lib/reading";

const KIND_LABEL: Record<string, string> = {
  gist: "Ideia principal",
  detail: "Detalhe",
  inference: "Inferência",
  vocabulary: "Vocabulário",
  "true-false": "Verdadeiro ou falso",
  order: "Ordem dos fatos",
};

/**
 * Player de reading da aula: pré-leitura, texto com palavra clicável,
 * fonte ajustável, ouvir o texto (voz do computador, rotulada) e
 * perguntas com gabarito/explicação só depois de responder (servidor).
 */
export function ReadingPlayer({
  activityId,
  title,
  reading,
}: {
  activityId: number;
  title: string;
  reading: StudentReadingActivity;
}) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [grade, setGrade] = useState<ReadingGrade | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [largeText, setLargeText] = useState(false);

  const allAnswered = reading.questions.every(
    (question) => answers[question.id] !== undefined,
  );

  const submit = async () => {
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/activities/${activityId}/reading`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = (await res.json()) as ReadingGrade & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Não foi possível corrigir agora.");
      setGrade(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível corrigir agora.");
    } finally {
      setSending(false);
    }
  };

  const listen = () => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(reading.text);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <section
      aria-labelledby={`reading-${activityId}-title`}
      className="space-y-4 rounded-lg border border-primary/25 bg-primary/5 p-5 dark:border-primary/30 dark:bg-primary/15 sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-white px-3 py-1 text-base font-bold uppercase tracking-wider text-primary shadow-xs dark:bg-black/20 dark:text-brand-200">
          Reading · {reading.level}
        </span>
        <span className="text-base font-medium text-muted-foreground">
          {reading.minutes} min
        </span>
      </div>
      <h4 id={`reading-${activityId}-title`} className="text-lg font-black">
        {title}
      </h4>
      <p className="text-base leading-relaxed text-muted-foreground">
        {reading.objective}
      </p>

      {reading.preReadingWords.length > 0 && (
        <div className="text-base">
          <p className="font-bold">Antes de ler, toque nestas palavras:</p>
          <WordLookup compact>
            <p className="mt-1 flex flex-wrap gap-2" lang="en">
              {reading.preReadingWords.map((word) => (
                <span
                  key={word}
                  className="rounded-full border-2 border-primary/30 px-4 py-2 font-semibold"
                >
                  {word}
                </span>
              ))}
            </p>
          </WordLookup>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={listen}
          className="min-h-11 rounded-lg border-2 border-current px-4 text-base font-bold"
        >
          🔊 Ouvir o texto (voz do computador)
        </button>
        <button
          type="button"
          aria-pressed={largeText}
          onClick={() => setLargeText(!largeText)}
          className="min-h-11 rounded-lg border-2 border-current px-4 text-base font-bold"
        >
          {largeText ? "Fonte normal" : "Fonte maior"}
        </button>
      </div>

      <WordLookup compact>
        <div
          lang="en"
          className={`space-y-3 rounded-lg bg-white p-4 leading-8 dark:bg-black/20 ${
            largeText ? "text-xl leading-9" : "text-lg"
          }`}
        >
          {reading.text.split(/\n{2,}/).map((paragraph, index) => (
            <p key={index} className="whitespace-pre-wrap">
              {paragraph.trim()}
            </p>
          ))}
        </div>
      </WordLookup>
      <p className="text-base text-muted-foreground">
        Toque numa palavra em inglês do texto para ver o significado.
      </p>

      <ol className="space-y-5">
        {reading.questions.map((question, qIndex) => {
          const result = grade?.results.find((item) => item.id === question.id);
          return (
            <li key={question.id}>
              <fieldset>
                <legend className="text-base font-bold leading-6">
                  {qIndex + 1}.{" "}
                  <span className="text-primary dark:text-brand-200">
                    {KIND_LABEL[question.kind] ?? "Pergunta"}:
                  </span>{" "}
                  <span lang="en">{question.prompt}</span>
                </legend>
                <div className="mt-2 space-y-2">
                  {question.options.map((option, optionIndex) => {
                    const selected = answers[question.id] === optionIndex;
                    const isAnswer = result && result.answer === optionIndex;
                    return (
                      <label
                        key={option}
                        className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 text-base font-semibold ${
                          isAnswer
                            ? "border-success-600 bg-success-50 dark:bg-success-950/40"
                            : selected
                              ? "border-primary bg-primary/10"
                              : "border-border bg-white dark:bg-black/20"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`reading-${activityId}-${question.id}`}
                          checked={selected}
                          disabled={Boolean(grade)}
                          onChange={() =>
                            setAnswers((current) => ({
                              ...current,
                              [question.id]: optionIndex,
                            }))
                          }
                          className="h-5 w-5 shrink-0"
                        />
                        <span lang="en">{option}</span>
                        {isAnswer && <span aria-hidden="true">✓</span>}
                      </label>
                    );
                  })}
                </div>
                {result && (
                  <p className="mt-2 text-base leading-6" aria-live="polite">
                    <strong>{result.correct ? "Certo!" : "Não foi dessa vez."}</strong>{" "}
                    {result.explanation}
                  </p>
                )}
              </fieldset>
            </li>
          );
        })}
      </ol>

      {error && (
        <p role="alert" className="text-base font-bold text-primary">
          {error}
        </p>
      )}

      {grade ? (
        <div className="space-y-3" aria-live="polite">
          <p className="text-lg font-black">
            Você acertou {grade.score} de {grade.total} ({grade.percent}%).
            Progresso registrado.
          </p>
          <button
            type="button"
            onClick={() => {
              setGrade(null);
              setAnswers({});
            }}
            className="min-h-11 rounded-lg border-2 border-current px-4 text-base font-bold"
          >
            Tentar de novo
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={!allAnswered || sending}
          onClick={() => void submit()}
          className="min-h-12 w-full rounded-lg bg-[#B5121B] px-6 text-base font-black text-white disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {sending
            ? "Corrigindo…"
            : allAnswered
              ? "Responder e ver a correção"
              : "Responda todas as perguntas"}
        </button>
      )}
    </section>
  );
}

export default ReadingPlayer;

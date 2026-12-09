"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, MessageCircle, RotateCcw } from "lucide-react";
import { track } from "@vercel/analytics";
import {
  LEVEL_TEST_QUESTIONS,
  levelForScore,
  levelTestWhatsAppMessage,
} from "@/lib/level-test";
import { buildWhatsAppUrl } from "@/lib/contact";

const CEFR_LADDER = ["A1", "A2", "B1", "B2"];

export function LevelTestQuiz() {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Array<number | null>>(
    () => LEVEL_TEST_QUESTIONS.map(() => null),
  );
  const [finished, setFinished] = useState(false);

  const total = LEVEL_TEST_QUESTIONS.length;
  const question = LEVEL_TEST_QUESTIONS[current];
  const score = useMemo(
    () =>
      LEVEL_TEST_QUESTIONS.reduce(
        (sum, q, index) => sum + (answers[index] === q.answer ? 1 : 0),
        0,
      ),
    [answers],
  );
  const result = useMemo(() => levelForScore(score, total), [score, total]);

  const choose = (optionIndex: number) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[current] = optionIndex;
      return next;
    });
  };

  const next = () => {
    if (current + 1 < total) {
      setCurrent(current + 1);
    } else {
      track("level_test_completed", { score });
      setFinished(true);
    }
  };

  const restart = () => {
    setAnswers(LEVEL_TEST_QUESTIONS.map(() => null));
    setCurrent(0);
    setFinished(false);
  };

  if (finished) {
    const resultIndex = CEFR_LADDER.indexOf(result.level);
    return (
      <div className="mx-auto max-w-3xl">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-10">
          <CheckCircle2 size={44} className="mx-auto text-red-600" aria-hidden="true" />
          <p className="mt-4 text-xs font-black uppercase tracking-[0.18em] text-red-600">
            Seu resultado
          </p>
          <h2 className="mt-2 text-3xl font-black text-slate-900 dark:text-white sm:text-4xl">
            {result.title}
          </h2>
          <p className="mt-3 text-base font-bold text-slate-700 dark:text-slate-200">
            Você acertou {score} de {total} perguntas.
          </p>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-600 dark:text-slate-300">
            {result.description} {result.nextStep}
          </p>

          <div
            className="mx-auto mt-8 flex max-w-md items-center justify-between gap-1"
            aria-label={`Escala de níveis: seu nível é ${result.level}`}
          >
            {CEFR_LADDER.map((level, index) => (
              <div key={level} className="flex flex-1 flex-col items-center gap-2">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-xs font-black ${
                    index <= resultIndex
                      ? "bg-red-600 text-white"
                      : "bg-slate-100 text-slate-400 dark:bg-slate-800"
                  }`}
                >
                  {level}
                </span>
                {index === resultIndex && (
                  <span className="text-[11px] font-black uppercase tracking-wide text-red-600">
                    Você está aqui
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a
              href={buildWhatsAppUrl(levelTestWhatsAppMessage(result, score, total))}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("level_test_whatsapp", { level: result.level })}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-red-600 px-6 text-sm font-black text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
            >
              <MessageCircle size={17} aria-hidden="true" />
              Agendar aula experimental gratuita
            </a>
            <Link
              href="/cursos"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 px-6 text-sm font-black text-slate-900 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
            >
              Ver cursos do nível {result.level}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>

          <p className="mx-auto mt-6 max-w-xl text-xs leading-5 text-slate-500 dark:text-slate-400">
            Este é o resultado de uma autoavaliação rápida de 10 perguntas — não é um
            exame oficial e não vale como certificado. Na aula experimental gratuita
            de 20 minutos, o Anderson confirma seu nível em conversa e indica o
            curso ideal para você.
          </p>
          <button
            type="button"
            onClick={restart}
            className="mt-4 inline-flex items-center gap-2 text-xs font-black uppercase tracking-wide text-red-600 hover:text-red-800"
          >
            <RotateCcw size={14} aria-hidden="true" /> Refazer o teste
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
        <span>
          Pergunta {current + 1} de {total} · Nível {question.level}
        </span>
        <span>{Math.round(((current + 1) / total) * 100)}% concluído</span>
      </div>
      <div
        className="mb-8 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
        role="progressbar"
        aria-valuenow={current + 1}
        aria-valuemin={1}
        aria-valuemax={total}
      >
        <div
          className="h-full rounded-full bg-red-600 transition-all"
          style={{ width: `${((current + 1) / total) * 100}%` }}
        />
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <h2 className="text-xl font-black leading-8 text-slate-900 dark:text-white sm:text-2xl">
          {question.prompt}
        </h2>
        <div className="mt-6 space-y-3" role="radiogroup" aria-label={question.prompt}>
          {question.options.map((option, index) => {
            const selected = answers[current] === index;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => choose(index)}
                className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 ${
                  selected
                    ? "border-red-600 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-100"
                    : "border-slate-200 bg-white text-slate-800 hover:border-red-300 hover:bg-red-50/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-black ${
                    selected
                      ? "border-red-600 bg-red-600 text-white"
                      : "border-slate-300 text-slate-500 dark:border-slate-600"
                  }`}
                >
                  {String.fromCharCode(65 + index)}
                </span>
                {option}
              </button>
            );
          })}
        </div>

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={() => setCurrent((c) => Math.max(0, c - 1))}
            disabled={current === 0}
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 px-6 text-sm font-black text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={next}
            disabled={answers[current] === null}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-red-600 px-8 text-sm font-black text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {current + 1 === total ? "Ver meu resultado" : "Próxima pergunta"}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

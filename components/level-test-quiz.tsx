"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, MessageCircle, RotateCcw, Wallet } from "lucide-react";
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
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRenderRef = useRef(true);

  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [current, finished]);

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
        <div className="surface-card p-6 text-center sm:p-10">
          <CheckCircle2 size={44} className="mx-auto text-primary dark:text-brand-300" aria-hidden="true" />
          <p className="section-kicker mt-4">
            Seu resultado
          </p>
          <h2 ref={headingRef} tabIndex={-1} className="mt-2 break-words text-3xl font-black text-[#0B1F3A] outline-none dark:text-foreground sm:text-4xl">
            {result.title}
          </h2>
          <p className="mt-2 text-base font-semibold text-muted-foreground">
            Resultado seu, sem cadastro e sem deixar contato. Guarde ou compartilhe como quiser.
          </p>
          <p className="mt-3 text-base font-bold text-foreground">
            Você acertou {score} de {total} perguntas.
          </p>
          <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-muted-foreground">
            {result.description} {result.nextStep}
          </p>

          <div
            className="mx-auto mt-8 flex max-w-md items-center justify-between gap-1"
            aria-label={`Escala de níveis: seu nível é ${result.level}`}
          >
            {CEFR_LADDER.map((level, index) => (
              <div key={level} className="flex flex-1 flex-col items-center gap-2">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-base font-black ${
                    index <= resultIndex
                      ? "bg-primary text-white dark:bg-[#B5121B]"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {level}
                </span>
                <span className="flex min-h-12 items-start text-center text-base font-black uppercase leading-6 tracking-wide text-primary dark:text-brand-300">
                  {index === resultIndex ? "Você está aqui" : ""}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a
              href={buildWhatsAppUrl(levelTestWhatsAppMessage(result, score, total))}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("level_test_whatsapp", { level: result.level })}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-black text-white transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:bg-[#B5121B]"
            >
              <MessageCircle size={17} aria-hidden="true" />
              Agendar aula experimental gratuita
            </a>
            <Link
              href="/cursos"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card px-6 text-base font-black text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Ver cursos do nível {result.level}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>

          <p className="mx-auto mt-6 max-w-xl text-base leading-6 text-muted-foreground">
            Este é o resultado de uma autoavaliação rápida de 10 perguntas — não é um
            exame oficial e não vale como certificado. Na aula experimental gratuita
            de cerca de 30 minutos, eu confirmo seu nível em conversa e indico o
            curso ideal para você.
          </p>
          <div className="mx-auto mt-8 grid max-w-2xl gap-3 text-left sm:grid-cols-2">
            <Link
              href="/materiais"
              onClick={() => track("level_test_next_step", { level: result.level, action: "materials" })}
              className="flex min-h-12 items-start gap-3 rounded-lg border border-[#0B1F3A]/25 p-4 text-base transition hover:border-[#B5121B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:border-border"
            >
              <BookOpen size={20} className="mt-0.5 shrink-0 text-[#B5121B] dark:text-brand-300" aria-hidden="true" />
              <span><strong className="block text-foreground">Comece por um guia gratuito</strong>
              <span className="text-muted-foreground">Baixe um material do nível {result.level} e pratique hoje, sem cadastro.</span></span>
            </Link>
            <Link
              href="/planos"
              onClick={() => track("level_test_next_step", { level: result.level, action: "plans" })}
              className="flex min-h-12 items-start gap-3 rounded-lg border border-[#0B1F3A]/25 p-4 text-base transition hover:border-[#B5121B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:border-border"
            >
              <Wallet size={20} className="mt-0.5 shrink-0 text-[#B5121B] dark:text-brand-300" aria-hidden="true" />
              <span><strong className="block text-foreground">Veja planos e preços</strong>
              <span className="text-muted-foreground">Valores e formatos na página de planos, sem letra miúda.</span></span>
            </Link>
          </div>
          <p className="mx-auto mt-6 max-w-xl text-base leading-6 text-muted-foreground">
            Prefere confirmar conversando? A experimental gratuita é online, dura
            cerca de 30 minutos e o horário é combinado no WhatsApp — terças e
            sábados não entram. Nada aqui promete fluência em prazo X: o plano a
            gente monta a partir do seu nível de hoje.
          </p>
          <button
            type="button"
            onClick={restart}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-base font-black uppercase tracking-wide text-primary transition hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:text-brand-200"
          >
            <RotateCcw size={14} aria-hidden="true" /> Refazer o teste
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-base font-bold text-muted-foreground">
        <span>
          Pergunta {current + 1} de {total} · Nível {question.level}
        </span>
        <span>{answers.filter((answer) => answer !== null).length} de {total} respondidas</span>
      </div>
      <div
        className="mb-8 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Perguntas respondidas"
        aria-valuenow={answers.filter((answer) => answer !== null).length}
        aria-valuemin={0}
        aria-valuemax={total}
      >
        <div
          className="h-full rounded-full bg-[#B5121B] transition-all"
          style={{ width: `${(answers.filter((answer) => answer !== null).length / total) * 100}%` }}
        />
      </div>

      <div className="surface-card p-6 sm:p-8">
        <h2 ref={headingRef} tabIndex={-1} className="break-words text-xl font-black leading-8 text-[#0B1F3A] outline-none dark:text-foreground sm:text-2xl">
          {question.prompt}
        </h2>
        <p className="mt-2 text-base text-muted-foreground">Escolha uma alternativa para continuar. Dá para voltar e trocar depois.</p>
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
                className={`flex min-h-12 w-full items-center gap-3 break-words rounded-lg border px-4 py-3.5 text-left text-base font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                  selected
                    ? "border-primary bg-primary/5 text-primary dark:bg-primary/15 dark:text-brand-100"
                    : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-primary/5"
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-base font-black ${
                    selected
                      ? "border-primary bg-primary text-white dark:bg-[#B5121B]"
                      : "border-border text-muted-foreground"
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
            className="inline-flex min-h-12 items-center justify-center rounded-lg border border-border bg-card px-6 text-base font-black text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={next}
            disabled={answers[current] === null}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-8 text-base font-black text-white transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#B5121B]"
          >
            {current + 1 === total ? "Ver meu resultado" : "Próxima pergunta"}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

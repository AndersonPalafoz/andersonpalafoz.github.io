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

  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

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
      // Sem score no analytics (B14): pontuação é desempenho do visitante.
      track("level_test_completed");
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
            role="img"
            className="mx-auto mt-8 flex max-w-md items-center justify-between gap-1"
            aria-label={`Escala de níveis A1, A2, B1 e B2: seu nível é ${result.level}`}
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
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-6 text-base font-black text-white shadow-[3px_3px_0_rgba(11,31,58,0.22)] transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <MessageCircle size={17} aria-hidden="true" />
              Agendar aula experimental gratuita
            </a>
            <Link
              href="/cursos"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] bg-card px-6 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]"
            >
              Ver cursos do nível {result.level}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>

          <p className="mx-auto mt-6 max-w-xl text-base leading-6 text-muted-foreground">
            Este é o resultado de uma autoavaliação rápida de 14 perguntas, com leitura — não é um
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
          <details className="mx-auto mt-8 max-w-2xl text-left">
            <summary className="flex min-h-11 cursor-pointer items-center text-base font-black text-primary underline underline-offset-4 dark:text-brand-300">
              Revisar minhas respostas (com explicação)
            </summary>
            <ol className="mt-4 space-y-4">
              {LEVEL_TEST_QUESTIONS.map((q, index) => {
                const chosen = answers[index];
                const correct = chosen === q.answer;
                return (
                  <li key={q.id} className="rounded-lg border border-border p-4 text-base leading-6">
                    <p className="font-bold">
                      {index + 1}. {correct ? "✓" : "✕"} <span lang="en">{q.prompt}</span>
                    </p>
                    <p className="mt-1">
                      Sua resposta:{" "}
                      <span lang="en">{chosen === null ? "—" : q.options[chosen]}</span>
                      {!correct && (
                        <> · Resposta certa: <span lang="en">{q.options[q.answer]}</span></>
                      )}
                    </p>
                    <p className="mt-1 text-muted-foreground">{q.explanation}</p>
                    <Link href={q.reviewHref} className="mt-1 inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4 dark:text-brand-300">
                      Revisar: {q.topic} →
                    </Link>
                  </li>
                );
              })}
            </ol>
            <p className="mt-4 text-base leading-6">
              Quer treinar agora?{" "}
              <Link href="/praticar/gramatica" className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4 dark:text-brand-300">
                Treino rápido de gramática →
              </Link>
            </p>
          </details>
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
          Pergunta {current + 1} de {total}
        </span>
        <span>{answers.filter((answer) => answer !== null).length} de {total} respondidas</span>
      </div>
      <div
        className="mb-8 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Perguntas respondidas"
        aria-valuenow={answers.filter((answer) => answer !== null).length}
        aria-valuetext={`${answers.filter((answer) => answer !== null).length} de ${total} perguntas respondidas`}
        aria-valuemin={0}
        aria-valuemax={total}
      >
        <div
          className="h-full rounded-full bg-[#B5121B] transition-all"
          style={{ width: `${(answers.filter((answer) => answer !== null).length / total) * 100}%` }}
        />
      </div>

      <div className="surface-card p-6 sm:p-8">
        {question.passage && (
          <div className="mb-5 rounded-lg border-2 border-[#0B1F3A]/20 bg-[#F4F6FA] p-4 dark:border-white/25 dark:bg-white/5">
            <p className="text-base font-black uppercase tracking-wide text-primary dark:text-brand-300">Leia o texto</p>
            <p lang="en" className="mt-2 text-lg leading-8">{question.passage}</p>
          </div>
        )}
        <h2 id="level-test-question" ref={headingRef} tabIndex={-1} className="break-words text-xl font-black leading-8 text-[#0B1F3A] outline-none dark:text-foreground sm:text-2xl">
          {question.prompt}
        </h2>
        <p id="level-test-hint" className="mt-2 text-base text-muted-foreground">Escolha uma alternativa para continuar. Dá para voltar e trocar depois. No teclado, use as setas para navegar entre as alternativas.</p>
        <div className="mt-6 space-y-3" role="radiogroup" aria-labelledby="level-test-question" aria-describedby="level-test-hint">
          {question.options.map((option, index) => {
            const selected = answers[current] === index;
            return (
              <button
                key={option}
                ref={(el) => { optionRefs.current[index] = el; }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected || (answers[current] === null && index === 0) ? 0 : -1}
                onClick={() => choose(index)}
                onKeyDown={(event) => {
                  const last = question.options.length - 1;
                  let target: number | null = null;
                  if (event.key === "ArrowDown" || event.key === "ArrowRight") target = index === last ? 0 : index + 1;
                  else if (event.key === "ArrowUp" || event.key === "ArrowLeft") target = index === 0 ? last : index - 1;
                  else if (event.key === "Home") target = 0;
                  else if (event.key === "End") target = last;
                  if (target === null) return;
                  event.preventDefault();
                  choose(target);
                  optionRefs.current[target]?.focus();
                }}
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
            className="inline-flex min-h-12 items-center justify-center rounded-lg border-2 border-[#0B1F3A] bg-card px-6 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={next}
            disabled={answers[current] === null}
            aria-describedby={answers[current] === null ? "level-test-hint" : undefined} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-8 text-base font-black text-white shadow-[3px_3px_0_rgba(11,31,58,0.22)] transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {current + 1 === total ? "Ver meu resultado" : "Próxima pergunta"}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

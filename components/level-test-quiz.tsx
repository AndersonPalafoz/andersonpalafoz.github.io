"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Headphones,
  MessageCircle,
  RotateCcw,
  Volume2,
  Wallet,
} from "lucide-react";
import { track } from "@vercel/analytics";
import {
  CEFR_LEVELS,
  LEVEL_TEST_QUESTIONS,
  LEVEL_TEST_START_ABILITY,
  LEVEL_TEST_TOTAL,
  SKILL_LABELS,
  levelTestWhatsAppMessage,
  nextAbility,
  pickNextQuestion,
  resultFromAnswers,
  type LevelAnswer,
  type LevelSkill,
} from "@/lib/level-test";
import { buildWhatsAppUrl } from "@/lib/contact";

type HistoryEntry = LevelAnswer & { abilityBefore: number };

export function LevelTestQuiz() {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [ability, setAbility] = useState(LEVEL_TEST_START_ABILITY);
  const [selected, setSelected] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [listeningSkipped, setListeningSkipped] = useState(false);
  const [plays, setPlays] = useState(0);
  const ttsAvailable = useSyncExternalStore(
    () => () => {},
    () => "speechSynthesis" in window,
    () => false,
  );
  const headingRef = useRef<HTMLHeadingElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const firstRenderRef = useRef(true);

  const question = useMemo(
    () =>
      finished
        ? null
        : pickNextQuestion(history, ability, listeningSkipped ? ["listening"] : []),
    [history, ability, finished, listeningSkipped],
  );
  const result = useMemo(() => resultFromAnswers(history, ability), [history, ability]);

  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    headingRef.current?.focus();
    setPlays(0);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, [question?.id, finished]);

  const playAudio = () => {
    if (!question?.audioText || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(question.audioText);
    utterance.lang = "en-US";
    utterance.rate = 0.92;
    const voice = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith("en"));
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
    setPlays((p) => p + 1);
  };

  const confirm = () => {
    if (!question || selected === null) return;
    const correct = selected === question.answer;
    const entry: HistoryEntry = {
      questionId: question.id,
      chosen: selected,
      correct,
      abilityBefore: ability,
    };
    const nextHistory = [...history, entry];
    setHistory(nextHistory);
    setAbility(nextAbility(ability, question, correct));
    setSelected(null);
    if (nextHistory.length >= LEVEL_TEST_TOTAL) {
      // Sem score no analytics: pontuação é desempenho do visitante.
      track("level_test_completed");
      setFinished(true);
    }
  };

  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory(history.slice(0, -1));
    setAbility(last.abilityBefore);
    setSelected(null);
    setFinished(false);
  };

  const restart = () => {
    setHistory([]);
    setAbility(LEVEL_TEST_START_ABILITY);
    setSelected(null);
    setFinished(false);
    setListeningSkipped(false);
  };

  if (finished) {
    const resultIndex = CEFR_LEVELS.indexOf(result.level);
    return (
      <div className="mx-auto max-w-3xl">
        <div className="surface-card p-6 text-center sm:p-10">
          <CheckCircle2 size={44} className="mx-auto text-primary dark:text-brand-300" aria-hidden="true" />
          <p className="section-kicker mt-4">Seu resultado</p>
          <h2 ref={headingRef} tabIndex={-1} className="mt-2 break-words text-3xl font-black text-[#0B1F3A] outline-none dark:text-foreground sm:text-4xl">
            {result.title}
          </h2>
          <p className="mt-2 text-base font-semibold text-muted-foreground">
            Resultado seu, sem cadastro e sem deixar contato. Guarde ou compartilhe como quiser.
          </p>
          <p className="mt-3 text-base font-bold text-foreground">
            Você acertou {result.score} de {result.total} perguntas
            {listeningSkipped ? " (escuta não avaliada)" : ""}.
          </p>
          <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-muted-foreground">
            {result.description} {result.nextStep}
          </p>

          <div
            role="img"
            className="mx-auto mt-8 flex max-w-lg items-start justify-between gap-1"
            aria-label={`Escala de níveis A1, A2, B1, B2 e C1: seu nível é ${result.level}`}
          >
            {CEFR_LEVELS.map((level, index) => (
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

          <div className="mx-auto mt-2 max-w-xl rounded-lg border border-[#0B1F3A]/25 p-5 text-left dark:border-border">
            <h3 className="text-base font-black uppercase tracking-wide text-[#0B1F3A] dark:text-foreground">
              Como você foi em cada habilidade
            </h3>
            <ul className="mt-4 space-y-3">
              {result.skills.map((s) => (
                <li key={s.skill}>
                  <div className="flex items-center justify-between text-base font-bold">
                    <span>{SKILL_LABELS[s.skill]}</span>
                    <span>{s.correct} de {s.total}</span>
                  </div>
                  <div
                    className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted"
                    role="img"
                    aria-label={`${SKILL_LABELS[s.skill]}: ${s.correct} de ${s.total} acertos`}
                  >
                    <div
                      className="h-full rounded-full bg-[#B5121B]"
                      style={{ width: `${s.total ? (s.correct / s.total) * 100 : 0}%` }}
                    />
                  </div>
                </li>
              ))}
              {listeningSkipped && (
                <li className="text-base text-muted-foreground">
                  Escuta: não avaliada neste teste (sem áudio). A gente confirma na aula experimental.
                </li>
              )}
            </ul>
            {result.strength && (
              <p className="mt-4 text-base leading-6">
                <strong>Ponto forte:</strong> {SKILL_LABELS[result.strength]}.
                {result.focus && result.focus !== result.strength && (
                  <> <strong>Para focar:</strong> {SKILL_LABELS[result.focus]}.</>
                )}
              </p>
            )}
            <p className="mt-3 text-base leading-6">
              <strong>Curso recomendado:</strong> {result.courseRecommendation}
            </p>
          </div>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a
              href={buildWhatsAppUrl(levelTestWhatsAppMessage(result, result.score, result.total))}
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
            Este é o resultado de uma autoavaliação adaptativa de {LEVEL_TEST_TOTAL} perguntas —
            gramática, vocabulário, leitura{listeningSkipped ? "" : " e escuta"} — não é um
            exame oficial e não vale como certificado. Na aula experimental gratuita de cerca de 30
            minutos, eu confirmo seu nível em conversa e indico o curso ideal para você.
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
          <details className="mx-auto mt-8 max-w-2xl text-left">
            <summary className="flex min-h-11 cursor-pointer items-center text-base font-black text-primary underline underline-offset-4 dark:text-brand-300">
              Revisar minhas respostas (com explicação)
            </summary>
            <ol className="mt-4 space-y-4">
              {history.map((entry, index) => {
                const q = LEVEL_TEST_QUESTIONS.find((item) => item.id === entry.questionId);
                if (!q) return null;
                return (
                  <li key={`${q.id}-${index}`} className="rounded-lg border border-border p-4 text-base leading-6">
                    <p className="font-bold">
                      {index + 1}. {entry.correct ? "✓" : "✕"}{" "}
                      <span className="font-black uppercase tracking-wide text-primary dark:text-brand-300">
                        {SKILL_LABELS[q.skill]} · {q.level}
                      </span>{" "}
                      <span lang="en">{q.prompt}</span>
                    </p>
                    {q.passage && <p lang="en" className="mt-1 text-muted-foreground">“{q.passage}”</p>}
                    {q.audioText && <p lang="en" className="mt-1 text-muted-foreground">Áudio: “{q.audioText}”</p>}
                    <p className="mt-1">
                      Sua resposta: <span lang="en">{q.options[entry.chosen]}</span>
                      {!entry.correct && (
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

  if (!question) return null;
  const current = history.length;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-base font-bold text-muted-foreground">
        <span>Pergunta {current + 1} de {LEVEL_TEST_TOTAL}</span>
        <span>{current} de {LEVEL_TEST_TOTAL} respondidas</span>
      </div>
      <div
        className="mb-8 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Perguntas respondidas"
        aria-valuenow={current}
        aria-valuetext={`${current} de ${LEVEL_TEST_TOTAL} perguntas respondidas`}
        aria-valuemin={0}
        aria-valuemax={LEVEL_TEST_TOTAL}
      >
        <div
          className="h-full rounded-full bg-[#B5121B] transition-all"
          style={{ width: `${(current / LEVEL_TEST_TOTAL) * 100}%` }}
        />
      </div>

      <div className="surface-card p-6 sm:p-8">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#0B1F3A] px-3 py-1 text-base font-black uppercase tracking-wide text-white dark:bg-white/10">
          {question.skill === "listening" && <Headphones size={16} aria-hidden="true" />}
          {SKILL_LABELS[question.skill as LevelSkill]}
        </p>
        {question.passage && (
          <div className="mb-5 rounded-lg border-2 border-[#0B1F3A]/20 bg-[#F4F6FA] p-4 dark:border-white/25 dark:bg-white/5">
            <p className="text-base font-black uppercase tracking-wide text-primary dark:text-brand-300">Leia o texto</p>
            <p lang="en" className="mt-2 text-lg leading-8">{question.passage}</p>
          </div>
        )}
        {question.audioText && (
          <div className="mb-5 rounded-lg border-2 border-[#0B1F3A]/20 bg-[#F4F6FA] p-4 dark:border-white/25 dark:bg-white/5">
            <p className="text-base font-black uppercase tracking-wide text-primary dark:text-brand-300">Ouça o áudio</p>
            {ttsAvailable ? (
              <>
                <button
                  type="button"
                  onClick={playAudio}
                  className="mt-3 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#0B1F3A] px-6 text-base font-black text-white transition hover:bg-[#12325E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:bg-white/15"
                >
                  <Volume2 size={18} aria-hidden="true" />
                  {plays === 0 ? "Ouvir" : "Ouvir de novo"}
                </button>
                <p className="mt-2 text-base text-muted-foreground" aria-live="polite">
                  {plays === 0
                    ? "Toque para ouvir. Pode repetir se precisar."
                    : `Você ouviu ${plays} ${plays === 1 ? "vez" : "vezes"}.`}
                </p>
              </>
            ) : (
              <p className="mt-2 text-base leading-6">
                O áudio não está disponível neste aparelho. Sem problema: pule a escuta e o
                resultado sai pelas outras habilidades.
              </p>
            )}
            <button
              type="button"
              onClick={() => { setListeningSkipped(true); setSelected(null); }}
              className="mt-3 inline-flex min-h-11 items-center rounded-lg px-2 text-base font-bold text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300"
            >
              Não consigo ouvir agora — pular a escuta
            </button>
          </div>
        )}
        <h2 id="level-test-question" ref={headingRef} tabIndex={-1} lang="en" className="break-words text-xl font-black leading-8 text-[#0B1F3A] outline-none dark:text-foreground sm:text-2xl">
          {question.prompt}
        </h2>
        <p id="level-test-hint" className="mt-2 text-base text-muted-foreground">
          Escolha uma alternativa e confirme. O teste se adapta: acertando, as perguntas sobem
          de nível; errando, descem. No teclado, use as setas entre as alternativas.
        </p>
        <div className="mt-6 space-y-3" role="radiogroup" aria-labelledby="level-test-question" aria-describedby="level-test-hint">
          {question.options.map((option, index) => {
            const isSelected = selected === index;
            return (
              <button
                key={option}
                ref={(el) => { optionRefs.current[index] = el; }}
                type="button"
                role="radio"
                aria-checked={isSelected}
                tabIndex={isSelected || (selected === null && index === 0) ? 0 : -1}
                onClick={() => setSelected(index)}
                onKeyDown={(event) => {
                  const last = question.options.length - 1;
                  let target: number | null = null;
                  if (event.key === "ArrowDown" || event.key === "ArrowRight") target = index === last ? 0 : index + 1;
                  else if (event.key === "ArrowUp" || event.key === "ArrowLeft") target = index === 0 ? last : index - 1;
                  else if (event.key === "Home") target = 0;
                  else if (event.key === "End") target = last;
                  if (target === null) return;
                  event.preventDefault();
                  setSelected(target);
                  optionRefs.current[target]?.focus();
                }}
                className={`flex min-h-12 w-full items-center gap-3 break-words rounded-lg border px-4 py-3.5 text-left text-base font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                  isSelected
                    ? "border-primary bg-primary/5 text-primary dark:bg-primary/15 dark:text-brand-100"
                    : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-primary/5"
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-base font-black ${
                    isSelected
                      ? "border-primary bg-primary text-white dark:bg-[#B5121B]"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {String.fromCharCode(65 + index)}
                </span>
                <span lang="en">{option}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={undo}
            disabled={history.length === 0}
            className="inline-flex min-h-12 items-center justify-center rounded-lg border-2 border-[#0B1F3A] bg-card px-6 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={selected === null}
            aria-describedby={selected === null ? "level-test-hint" : undefined}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-8 text-base font-black text-white shadow-[3px_3px_0_rgba(11,31,58,0.22)] transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {current + 1 === LEVEL_TEST_TOTAL ? "Ver meu resultado" : "Confirmar e continuar"}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

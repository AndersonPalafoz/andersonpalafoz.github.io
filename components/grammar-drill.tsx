"use client";

import { useState } from "react";
import Link from "next/link";
import { GRAMMAR_DRILL_EXEMPLAR } from "@/lib/grammar-drill";

/**
 * Drill curto de gramática com feedback imediato (estrutura + link de
 * revisão). Itens molde/exemplar genéricos — ver lib/grammar-drill.ts.
 */
export function GrammarDrill() {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const answered = Object.keys(answers).length;
  const correct = GRAMMAR_DRILL_EXEMPLAR.filter(
    (item) => answers[item.id] === item.answer,
  ).length;

  return (
    <section aria-labelledby="grammar-drill-title" className="space-y-5">
      <div>
        <h2 id="grammar-drill-title" className="text-2xl font-black">
          Treino rápido de gramática
        </h2>
        <p className="mt-2 text-base leading-6 text-muted-foreground">
          {GRAMMAR_DRILL_EXEMPLAR.length} frases curtas, correção na hora e
          link para revisar a estrutura.{" "}
          <span className="font-semibold">
            Exemplar (molde) em revisão do professor — os guias completos
            ficam em Materiais.
          </span>
        </p>
        <p className="mt-1 text-base font-bold" aria-live="polite">
          {answered} de {GRAMMAR_DRILL_EXEMPLAR.length} respondidas ·{" "}
          {correct} certas
        </p>
      </div>

      <ol className="space-y-5">
        {GRAMMAR_DRILL_EXEMPLAR.map((item, index) => {
          const chosen = answers[item.id];
          const done = chosen !== undefined;
          return (
            <li
              key={item.id}
              className="rounded-lg border border-border bg-white p-5 dark:bg-card"
            >
              <fieldset>
                <legend className="text-base font-bold leading-6">
                  {index + 1}. <span lang="en">{item.prompt}</span>
                </legend>
                <div className="mt-3 flex flex-wrap gap-2" lang="en">
                  {item.options.map((option, optionIndex) => {
                    const selected = chosen === optionIndex;
                    const isAnswer = done && item.answer === optionIndex;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setAnswers((current) => ({ ...current, [item.id]: optionIndex }))
                        }
                        className={`min-h-11 rounded-lg border-2 px-4 text-base font-bold ${
                          isAnswer
                            ? "border-success-600 bg-success-50 dark:bg-success-950/40"
                            : selected
                              ? "border-[#B5121B] bg-[#FDECEC] dark:bg-brand-950"
                              : "border-border"
                        }`}
                      >
                        {option}
                        {isAnswer ? " ✓" : selected && done ? " ✕" : ""}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              {done && (
                <div className="mt-3 space-y-1 text-base leading-6" aria-live="polite">
                  <p>
                    <strong>
                      {chosen === item.answer ? "Certo!" : "Quase."} Estrutura:{" "}
                      {item.structure}.
                    </strong>{" "}
                    {item.explanation}
                  </p>
                  <Link
                    href={item.reviewHref}
                    className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4 dark:text-brand-300"
                  >
                    {item.reviewLabel} →
                  </Link>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {answered === GRAMMAR_DRILL_EXEMPLAR.length && (
        <button
          type="button"
          onClick={() => setAnswers({})}
          className="min-h-11 rounded-lg border-2 border-current px-4 text-base font-bold"
        >
          Refazer o treino
        </button>
      )}
    </section>
  );
}

export default GrammarDrill;

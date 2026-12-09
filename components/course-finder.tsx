"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle, Search } from "lucide-react";
import { track } from "@vercel/analytics";
import { buildWhatsAppUrl } from "@/lib/contact";

// Buscador de cursos no padrão do CNA: um mini-questionário de 3 campos
// (objetivo, nível, formato) que termina recomendando um curso — ou, se não
// houver curso publicado ou nenhum curso combinar, leva à aula experimental
// gratuita no WhatsApp, sem beco sem saída.
export type FinderCourse = {
  id: number;
  title: string;
  level: string | null;
  category: string | null;
  description: string | null;
  courseType?: number | null;
  syncModality?: string | null;
  modalities: string[];
};

const GOALS = [
  { id: "comecar", label: "Começar do zero", levels: ["A1", "A2", "Básico"] },
  { id: "conversar", label: "Conversar com confiança", levels: ["B1", "B2", "Intermediário"] },
  { id: "trabalho", label: "Inglês para o trabalho", levels: ["B2", "C1", "Avançado"] },
  { id: "prova", label: "Me preparar para uma prova", levels: ["B2", "C1", "C2", "Avançado"] },
] as const;

const FORMATS = [
  { id: "any", label: "Tanto faz" },
  { id: "online", label: "Online (ao vivo)" },
  { id: "presencial", label: "Presencial" },
] as const;

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2", "Básico", "Intermediário", "Avançado"];

function normalizeLevel(level: string | null): string {
  return (level ?? "").trim();
}

function matchesFormat(course: FinderCourse, format: string): boolean {
  if (format === "any") return true;
  const haystack = [course.syncModality, ...course.modalities]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  if (!haystack.trim()) return true; // sem informação de formato, não esconde o curso
  return haystack.includes(format === "online" ? "online" : "presencial");
}

export function CourseFinder({ courses }: { courses: FinderCourse[] }) {
  const [goal, setGoal] = useState<string | null>(null);
  const [level, setLevel] = useState<string>("unknown");
  const [format, setFormat] = useState<string>("any");
  const [searched, setSearched] = useState(false);

  const availableLevels = useMemo(
    () => LEVELS.filter((l) => courses.some((c) => normalizeLevel(c.level) === l)),
    [courses],
  );

  const results = useMemo(() => {
    if (!searched) return [];
    const goalEntry = GOALS.find((g) => g.id === goal);
    return courses.filter((course) => {
      const courseLevel = normalizeLevel(course.level);
      const matchesGoal =
        !goalEntry ||
        (goalEntry.levels as readonly string[]).includes(courseLevel) ||
        courseLevel === "";
      const matchesLevel =
        level === "unknown" || level === "all" || courseLevel === level || courseLevel === "";
      return matchesGoal && matchesLevel && matchesFormat(course, format);
    });
  }, [searched, courses, goal, level, format]);

  const trialMessage =
    "Olá, Anderson!\n\nUsei o buscador de cursos no seu site e gostaria de agendar uma aula experimental gratuita de 20 minutos para descobrir o curso ideal para mim.";

  if (courses.length === 0) {
    return (
      <div className="mb-10 rounded-3xl border border-slate-200 bg-slate-50 p-6 text-center dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <h2 className="text-xl font-black text-slate-900 dark:text-white">
          Ainda não há cursos publicados
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-7 text-slate-600 dark:text-slate-300">
          Enquanto o catálogo é preparado, você já pode começar: faça o teste de
          nível gratuito e agende uma aula experimental de 20 minutos para
          descobrir o melhor caminho para você.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/teste-de-nivel"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-red-600 px-6 text-sm font-black text-white transition hover:bg-red-700"
          >
            <Search size={17} aria-hidden="true" /> Fazer o teste de nível gratuito
          </Link>
          <a
            href={buildWhatsAppUrl(trialMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 text-sm font-black text-slate-900 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <MessageCircle size={17} aria-hidden="true" /> Agendar aula experimental
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-10 rounded-3xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
      <h2 className="text-xl font-black text-slate-900 dark:text-white">
        Encontre o curso ideal para você
      </h2>
      <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
        Responda 3 perguntas rápidas e veja os cursos que combinam com o seu
        momento. Não sabe seu nível?{" "}
        <Link href="/teste-de-nivel" className="font-black text-red-600 hover:text-red-800">
          Faça o teste gratuito
        </Link>
        .
      </p>

      <div className="mt-6 space-y-5">
        <fieldset>
          <legend className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
            1 · Qual é o seu objetivo?
          </legend>
          <div className="flex flex-wrap gap-2">
            {GOALS.map((g) => (
              <button
                key={g.id}
                type="button"
                aria-pressed={goal === g.id}
                onClick={() => setGoal(g.id)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 ${
                  goal === g.id
                    ? "bg-red-600 text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:border-red-300 hover:text-red-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <fieldset>
            <legend className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
              2 · Qual é o seu nível?
            </legend>
            <select
              value={level}
              onChange={(event) => setLevel(event.target.value)}
              aria-label="Seu nível de inglês"
              className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="unknown">Não sei — mostrar todos</option>
              <option value="all">Todos os níveis</option>
              {availableLevels.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
              3 · Como prefere estudar?
            </legend>
            <div className="flex flex-wrap gap-2">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={format === f.id}
                  onClick={() => setFormat(f.id)}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 ${
                    format === f.id
                      ? "bg-red-600 text-white"
                      : "border border-slate-300 bg-white text-slate-700 hover:border-red-300 hover:text-red-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <button
          type="button"
          onClick={() => {
            track("course_finder_search", { goal: goal ?? "none", level, format });
            setSearched(true);
          }}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-red-600 px-8 text-sm font-black text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
        >
          <Search size={17} aria-hidden="true" /> Buscar meu curso
        </button>
      </div>

      {searched && (
        <div className="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800">
          {results.length > 0 ? (
            <>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                {results.length === 1
                  ? "1 curso combina com você:"
                  : `${results.length} cursos combinam com você:`}
              </p>
              <ul className="mt-4 space-y-3">
                {results.slice(0, 3).map((course) => (
                  <li
                    key={course.id}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-black text-slate-900 dark:text-white">{course.title}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {course.level ? `Nível ${course.level}` : "Todos os níveis"}
                        {course.category ? ` · ${course.category}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Link
                        href={`/cursos/${course.id}`}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-black text-white transition hover:bg-red-700"
                      >
                        Ver curso <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                      <a
                        href={buildWhatsAppUrl(
                          `Olá, Anderson!\n\nVi o curso "${course.title}" no buscador do seu site e gostaria de agendar uma aula experimental gratuita de 20 minutos.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Perguntar sobre o curso ${course.title} no WhatsApp`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 px-3 text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200"
                      >
                        <MessageCircle size={16} aria-hidden="true" />
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
              {results.length > 3 && (
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  Mostrando 3 de {results.length} — role a página para ver o catálogo
                  completo abaixo.
                </p>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="font-black text-slate-900 dark:text-white">
                Nenhum curso publicado combina com essas respostas — mas você já pode
                começar.
              </p>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">
                Faça o teste de nível gratuito e agende uma aula experimental de 20
                minutos: o Anderson confirma seu nível em conversa e indica o melhor
                caminho para você.
              </p>
              <div className="mt-4 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  href="/teste-de-nivel"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-xs font-black text-white transition hover:bg-red-700"
                >
                  Fazer o teste de nível gratuito
                </Link>
                <a
                  href={buildWhatsAppUrl(trialMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 text-xs font-black text-slate-900 transition hover:bg-slate-50 dark:border-slate-600 dark:text-white"
                >
                  <MessageCircle size={15} aria-hidden="true" /> Agendar aula experimental
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

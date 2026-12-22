"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle, Search } from "lucide-react";
import { track } from "@vercel/analytics";
import { buildWhatsAppUrl } from "@/lib/contact";
import { EmptyState } from "@/components/empty-state";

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
  { id: "trabalho", label: "Inglês para o trabalho", levels: ["A2", "B1", "B2"] },
  { id: "prova", label: "Me preparar para uma prova", levels: ["B1", "B2"] },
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
    "Olá, Anderson!\n\nUsei o buscador de cursos no seu site e gostaria de agendar uma aula experimental gratuita de cerca de 30 minutos para descobrir o curso ideal para mim.";

  if (courses.length === 0) {
    return (
      <EmptyState
        icon={<Search size={24} aria-hidden="true" />}
        title="Comece pela trilha do seu nível"
        description="As aulas são organizadas do A1 ao B2, no formato individual online, presencial em Salvador ou turma online. Faça o teste gratuito e agende a experimental de cerca de 30 minutos para confirmar nível, objetivo e formato."
        action={
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/teste-de-nivel"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-black text-white transition hover:bg-primary/90 dark:bg-[#B5121B]"
            >
              <Search size={17} aria-hidden="true" /> Fazer o teste de nível gratuito
            </Link>
            <a
              href={buildWhatsAppUrl(trialMessage)}
              onClick={() => track("whatsapp_click", { placement: "course-finder", action: "trial" })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card px-6 text-base font-black text-foreground transition hover:bg-muted"
            >
              <MessageCircle size={17} aria-hidden="true" /> Agendar aula experimental
            </a>
          </div>
        }
        className="mb-10 p-6 text-center sm:p-8"
      />
    );
  }

  return (
    <div className="surface-card mb-10 p-6 sm:p-8">
      <h2 className="text-xl font-black text-foreground">
        Qual curso combina com você?
      </h2>
      <p className="mt-2 text-base leading-6 text-muted-foreground">
        Responda 3 perguntas rápidas e veja os cursos que combinam com o seu
        momento. Não sabe seu nível?{" "}
        <Link href="/teste-de-nivel" className="font-black text-primary hover:text-primary/80 dark:text-brand-300 dark:hover:text-brand-200">
          Faça o teste gratuito
        </Link>
        .
      </p>

      <div className="mt-6 space-y-5">
        <fieldset>
          <legend className="mb-2 text-xs font-black uppercase tracking-wide text-muted-foreground">
            1 · Qual é o seu objetivo?
          </legend>
          <div className="flex flex-wrap gap-2">
            {GOALS.map((g) => (
              <button
                key={g.id}
                type="button"
                aria-pressed={goal === g.id}
                onClick={() => setGoal(g.id)}
                className={`inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-base font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                  goal === g.id
                    ? "bg-primary text-white dark:bg-[#B5121B]"
                    : "border border-border bg-card text-foreground hover:border-primary/25 hover:text-primary dark:hover:text-brand-200"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <fieldset>
            <legend className="mb-2 text-xs font-black uppercase tracking-wide text-muted-foreground">
              2 · Qual é o seu nível?
            </legend>
            <select
              value={level}
              onChange={(event) => setLevel(event.target.value)}
              aria-label="Seu nível de inglês"
              className="field-control h-12 w-full font-bold"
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
            <legend className="mb-2 text-xs font-black uppercase tracking-wide text-muted-foreground">
              3 · Como prefere estudar?
            </legend>
            <div className="flex flex-wrap gap-2">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={format === f.id}
                  onClick={() => setFormat(f.id)}
                  className={`inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-base font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                    format === f.id
                      ? "bg-primary text-white dark:bg-[#B5121B]"
                      : "border border-border bg-card text-foreground hover:border-primary/25 hover:text-primary dark:hover:text-brand-200"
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
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-8 text-base font-black text-white transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:bg-[#B5121B]"
        >
          <Search size={17} aria-hidden="true" /> Buscar meu curso
        </button>
      </div>

      {searched && (
        <div className="mt-8 border-t border-border pt-6">
          {results.length > 0 ? (
            <>
              <p className="text-base font-black text-foreground">
                {results.length === 1
                  ? "1 curso combina com você:"
                  : `${results.length} cursos combinam com você:`}
              </p>
              <ul className="mt-4 space-y-3">
                {results.slice(0, 3).map((course) => (
                  <li
                    key={course.id}
                    className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-black text-foreground">{course.title}</p>
                      <p className="mt-1 text-base text-muted-foreground">
                        {course.level ? `Nível ${course.level}` : "Todos os níveis"}
                        {course.category ? ` · ${course.category}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Link
                        href={`/cursos/${course.id}`}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-4 text-base font-black text-white transition hover:bg-primary/90 dark:bg-[#B5121B]"
                      >
                        Ver curso <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                      <a
                        href={buildWhatsAppUrl(
                          `Olá, Anderson!\n\nVi o curso "${course.title}" no buscador do seu site e gostaria de agendar uma aula experimental gratuita de cerca de 30 minutos.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Perguntar sobre o curso ${course.title} no WhatsApp`}
                        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-3 text-foreground transition hover:bg-muted"
                      >
                        <MessageCircle size={16} aria-hidden="true" />
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
              {results.length > 3 && (
                <p className="mt-3 text-base text-muted-foreground">
                  Mostrando 3 de {results.length} — role a página para ver o catálogo
                  completo abaixo.
                </p>
              )}
            </>
          ) : (
            <EmptyState
              icon={<Search size={24} aria-hidden="true" />}
              title="Nenhum item do catálogo combina com essas respostas — mas você já pode começar."
              description="Faça o teste de nível gratuito e agende uma aula experimental de cerca de 30 minutos: eu confirmo seu nível em conversa e indico a trilha e o formato para você."
              action={
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Link
                    href="/teste-de-nivel"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-base font-black text-white transition hover:bg-primary/90 dark:bg-[#B5121B]"
                  >
                    Fazer o teste de nível gratuito
                  </Link>
                  <a
                    href={buildWhatsAppUrl(trialMessage)}
              onClick={() => track("whatsapp_click", { placement: "course-finder", action: "trial" })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 text-base font-black text-foreground transition hover:bg-muted"
                  >
                    <MessageCircle size={15} aria-hidden="true" /> Agendar aula experimental
                  </a>
                </div>
              }
              className="p-5 text-center"
            />
          )}
        </div>
      )}
    </div>
  );
}

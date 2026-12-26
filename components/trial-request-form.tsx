"use client";

import { useMemo, useState } from "react";
import { track } from "@vercel/analytics";
import { CalendarCheck2, Check, MessageCircle } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/contact";

const OBJECTIVES = [
  "Trabalho e entrevista",
  "Viagem e conversação",
  "Jovens e reforço escolar",
  "Começar do zero",
  "Outro objetivo",
] as const;

const FORMATS = [
  "Individual online",
  "Individual presencial em Salvador",
  "Turma online",
  "Ainda não sei",
] as const;

const LEVELS = [
  "Ainda não sei meu nível",
  "Iniciante",
  "Básico",
  "Intermediário",
  "Avançado",
] as const;

const DAYS = ["Segunda", "Quarta", "Quinta", "Sexta", "Domingo"] as const;
const PERIODS = ["Manhã", "Tarde", "Noite"] as const;

const fieldClassName =
  "h-12 w-full rounded-lg border border-border bg-white px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-border dark:bg-background dark:text-foreground";

function toggleValue(values: string[], value: string) {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

export function TrialRequestForm() {
  const [name, setName] = useState("");
  const [objective, setObjective] = useState<(typeof OBJECTIVES)[number]>(OBJECTIVES[0]);
  const [format, setFormat] = useState<(typeof FORMATS)[number]>(FORMATS[0]);
  const [level, setLevel] = useState<(typeof LEVELS)[number]>(LEVELS[0]);
  const [days, setDays] = useState<string[]>([]);
  const [periods, setPeriods] = useState<string[]>([]);

  const message = useMemo(() => {
    const lines = [
      "Olá, Anderson!",
      "",
      "Quero agendar uma aula experimental gratuita de inglês (online, cerca de 30 minutos).",
      name.trim() ? `Nome: ${name.trim()}` : null,
      `Objetivo: ${objective}`,
      `Formato de interesse depois da experimental: ${format}`,
      `Nível aproximado: ${level}`,
      `Dias preferidos: ${days.length ? days.join(", ") : "a combinar"}`,
      `Períodos preferidos: ${periods.length ? periods.join(", ") : "a combinar"}`,
      "",
      "Sei que terças e sábados não entram. Pode me dizer os próximos horários disponíveis nos outros dias?",
    ].filter(Boolean);

    return lines.join("\n");
  }, [days, format, level, name, objective, periods]);

  const whatsappUrl = buildWhatsAppUrl(message);

  return (
    <div className="surface-card p-6 sm:p-8 lg:p-10">
      <div className="mb-7">
        <p className="section-kicker mb-2">Aula experimental gratuita</p>
        <h2 className="text-3xl font-bold text-foreground dark:text-foreground">Monte a mensagem</h2>
        <p className="mt-2 text-base leading-7 text-muted-foreground">
          Sempre online, cerca de 30 minutos. Você revisa no WhatsApp antes de enviar.
        </p>
      </div>

      <form className="space-y-6" onSubmit={(event) => event.preventDefault()}>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="trial-name" className="mb-2 block text-base font-semibold text-foreground dark:text-foreground">
              Seu nome <span className="font-normal text-muted-foreground">(opcional)</span>
            </label>
            <input
              id="trial-name"
              aria-describedby="trial-name-hint"
              name="name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Como posso te chamar?"
              className={fieldClassName}
            />
            <p id="trial-name-hint" className="mt-2 text-base text-muted-foreground dark:text-muted-foreground">Opcional: entra na mensagem só se você preencher.</p>
          </div>

          <div>
            <label htmlFor="trial-objective" className="mb-2 block text-base font-semibold text-foreground dark:text-foreground">
              Objetivo
            </label>
            <select
              id="trial-objective"
              value={objective}
              onChange={(event) => setObjective(event.target.value as (typeof OBJECTIVES)[number])}
              className={fieldClassName}
            >
              {OBJECTIVES.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="trial-format" className="mb-2 block text-base font-semibold text-foreground dark:text-foreground">
              Formato de interesse depois da experimental
            </label>
            <select
              id="trial-format"
              value={format}
              onChange={(event) => setFormat(event.target.value as (typeof FORMATS)[number])}
              className={fieldClassName}
            >
              {FORMATS.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="trial-level" className="mb-2 block text-base font-semibold text-foreground dark:text-foreground">
              Nível aproximado
            </label>
            <select
              id="trial-level"
              value={level}
              onChange={(event) => setLevel(event.target.value as (typeof LEVELS)[number])}
              className={fieldClassName}
            >
              {LEVELS.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>
        </div>

        <details className="filter-details rounded-lg border border-border p-3">
          <summary>
            <span>Preferência de dia e horário <span className="font-semibold text-muted-foreground">(opcional)</span></span>
            <span className="filter-chevron text-primary dark:text-brand-300" aria-hidden="true">⌄</span>
          </summary>
          <div className="space-y-6 px-2 pb-2 pt-4">
        <fieldset aria-describedby="trial-days-hint">
          <legend className="mb-3 text-base font-semibold text-foreground dark:text-foreground">
            Dias preferidos <span className="font-normal text-muted-foreground">(opcional)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((day) => {
              const selected = days.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setDays((current) => toggleValue(current, day))}
                  className={`min-h-11 rounded-full border px-4 text-base font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    selected
                      ? "border-[#0B1F3A] bg-[#0B1F3A] text-white dark:border-white dark:bg-white dark:text-[#0B1F3A]"
                      : "border-border bg-white text-foreground hover:border-primary hover:text-primary dark:bg-background dark:text-foreground dark:hover:border-brand-300 dark:hover:text-brand-300"
                  }`}
                >
                  {selected && <Check size={16} aria-hidden="true" className="mr-1 inline" />}{day}
                </button>
              );
            })}
          </div>
          <p id="trial-days-hint" className="mt-2 text-base text-muted-foreground dark:text-muted-foreground">
            Terças e sábados não entram nas opções dos cursos próprios. Sem marcar nada, combinamos na conversa.
          </p>
        </fieldset>

        <fieldset>
          <legend className="mb-3 text-base font-semibold text-foreground dark:text-foreground">
            Períodos preferidos <span className="font-normal text-muted-foreground">(opcional)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {PERIODS.map((period) => {
              const selected = periods.includes(period);
              return (
                <button
                  key={period}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setPeriods((current) => toggleValue(current, period))}
                  className={`min-h-11 rounded-full border px-4 text-base font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    selected
                      ? "border-[#0B1F3A] bg-[#0B1F3A] text-white dark:border-white dark:bg-white dark:text-[#0B1F3A]"
                      : "border-border bg-white text-foreground hover:border-primary hover:text-primary dark:bg-background dark:text-foreground dark:hover:border-brand-300 dark:hover:text-brand-300"
                  }`}
                >
                  {selected && <Check size={16} aria-hidden="true" className="mr-1 inline" />}{period}
                </button>
              );
            })}
          </div>
        </fieldset>

          </div>
        </details>

        <details className="filter-details rounded-lg border border-[#0B1F3A]/20 p-3 dark:border-border">
          <summary>
            <span>Prévia da mensagem</span>
            <span className="filter-chevron text-primary dark:text-brand-300" aria-hidden="true">⌄</span>
          </summary>
          <div className="px-2 pb-2 pt-2">
            <p id="trial-preview-note" className="text-base leading-6 text-muted-foreground">
              É exatamente isto que abre no WhatsApp. Nada é enviado antes de você apertar enviar lá.
            </p>
            <pre className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-white p-4 font-sans text-base leading-7 text-foreground dark:bg-card dark:text-foreground">{message}</pre>
          </div>
        </details>
        <div className="flex flex-col gap-3 border-t border-border pt-6 dark:border-border sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-base leading-6 text-muted-foreground dark:text-muted-foreground">
            <CalendarCheck2 className="mt-0.5 shrink-0 text-primary dark:text-brand-300" size={20} aria-hidden="true" />
            Nenhum horário é reservado automaticamente. Eu confirmo no WhatsApp.
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              track("trial_request_whatsapp", {
                objective,
                format,
                level,
                days: days.length,
                periods: periods.length,
              })
            }
            aria-describedby="trial-preview-note" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-6 py-3 text-base font-bold text-white shadow-[3px_3px_0_rgba(11,31,58,0.22)] transition hover:bg-[#8F0E15] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 active:scale-[0.98]"
          >
            <MessageCircle size={18} aria-hidden="true" />
            Enviar pelo WhatsApp
          </a>
        </div>
      </form>
    </div>
  );
}

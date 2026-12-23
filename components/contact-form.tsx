"use client";

import React, { FormEvent, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import { track } from "@vercel/analytics";
import { CONTACT_WHATSAPP_URL } from "@/lib/contact";

const SUBJECT_OPTIONS = [
  "Dúvida sobre cursos",
  "Agendamento de aula presencial",
  "Aulas particulares personalizadas",
  "Sugestão de conteúdo",
  "Parceria",
  "Feedback",
  "Outro assunto",
];

const SUBMIT_DELAY_MS = 350;
type FormStatus = "idle" | "success" | "error";

type ContactFormContext = {
  courseId: number;
  courseName: string;
  courseType: 3 | 5;
  initialSubject: string;
  initialMessage: string;
};

type ContactFormProps = {
  onMailto?: (mailto: string) => void;
  courseContext?: ContactFormContext;
};

export function ContactForm({ onMailto, courseContext }: ContactFormProps) {
  const [status, setStatus] = useState<FormStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<"name" | "email" | "subject" | "message", string>>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get("name") ?? "").trim();
    const email = String(values.get("email") ?? "").trim();
    const subject = String(values.get("subject") ?? "").trim();
    const message = String(values.get("message") ?? "").trim();

    setStatus("idle");
    setErrorMessage("");
    setFieldErrors({});

    const errors: typeof fieldErrors = {};
    if (name.length < 2) errors.name = "Escreva seu nome completo.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Confira o e-mail: ele precisa ter @ e domínio, como seu@email.com.";
    if (!subject) errors.subject = "Escolha um assunto para eu saber por onde começar.";
    if (message.length < 10) errors.message = "Conte um pouco mais: a mensagem precisa de pelo menos 10 caracteres.";
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMessage("Falta conferir alguns campos marcados abaixo — nada foi enviado ainda.");
      setStatus("error");
      const firstInvalid = (["name", "email", "subject", "message"] as const).find((field) => errors[field]);
      if (firstInvalid) document.getElementById(`contact-${firstInvalid}`)?.focus();
      return;
    }
    setIsSubmitting(true);

    try {

      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, SUBMIT_DELAY_MS);
      });

      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, message, website: String(values.get("website") ?? "") }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível enviar a mensagem.");
      form.reset();
      track("contact_form_submit", { subject, course_context: Boolean(courseContext) });
      setStatus("success");
    } catch (error) {
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : "Não foi possível enviar agora. Tente de novo ou me chama no WhatsApp.",
      );
      setStatus("error");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="surface-card p-6 sm:p-8 lg:p-10">
      <div className="mb-8">
        <p className="section-kicker mb-2">
          Formulário de contato
        </p>
        <h2 className="text-3xl font-bold text-foreground dark:text-foreground">Envie uma mensagem</h2>
              <p className="mt-3 text-base leading-7 text-muted-foreground dark:text-muted-foreground">
          Conta com calma o que você precisa: objetivo, nível aproximado e, se for sobre aula, os dias que funcionam para você (terças e sábados não entram). A mensagem chega direto para mim.
        </p>
              {courseContext && (
                <p className="mt-4 rounded-lg bg-primary/5 p-4 text-base leading-6 text-brand-800 dark:bg-primary/15 dark:text-brand-200" role="note">
                  Esta mensagem está contextualizada para o curso <strong>{courseContext.courseName}</strong>. Você poderá revisar tudo antes de enviar.
                </p>
              )}
      </div>

      <form className="space-y-6" onInput={(event) => { const field = (event.target as HTMLInputElement).name as keyof typeof fieldErrors; if (fieldErrors[field]) setFieldErrors((current) => ({ ...current, [field]: undefined })); }} onSubmit={handleSubmit} aria-busy={isSubmitting} noValidate aria-describedby={status === "error" ? "contact-form-error" : undefined}>
        <div className="sr-only" aria-hidden="true"><label>Não preencha este campo<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label></div>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="contact-name" className="mb-2 block text-base font-semibold text-foreground dark:text-foreground">
              Nome completo <span className="text-primary dark:text-brand-300" aria-hidden="true">*</span>
            </label>
            <input
              id="contact-name"
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? "contact-name-error" : undefined}
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Seu nome"
              required
              minLength={2}
              disabled={isSubmitting}
              className="h-12 w-full rounded-lg border border-border bg-white dark:border-border dark:bg-background px-4 text-base text-foreground dark:text-foreground outline-none transition placeholder:text-muted-foreground dark:placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted/60 dark:disabled:bg-muted"
            />
            {fieldErrors.name && <p id="contact-name-error" className="mt-2 text-base font-semibold text-brand-800 dark:text-brand-200">{fieldErrors.name}</p>}
          </div>

          <div>
            <label htmlFor="contact-email" className="mb-2 block text-base font-semibold text-foreground dark:text-foreground">
              E-mail <span className="text-primary dark:text-brand-300" aria-hidden="true">*</span>
            </label>
            <input
              id="contact-email"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "contact-email-error" : undefined}
              name="email"
              type="email"
              autoComplete="email"
              placeholder="seu@email.com"
              required
              disabled={isSubmitting}
              className="h-12 w-full rounded-lg border border-border bg-white dark:border-border dark:bg-background px-4 text-base text-foreground dark:text-foreground outline-none transition placeholder:text-muted-foreground dark:placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted/60 dark:disabled:bg-muted"
            />
            {fieldErrors.email && <p id="contact-email-error" className="mt-2 text-base font-semibold text-brand-800 dark:text-brand-200">{fieldErrors.email}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="contact-subject" className="mb-2 block text-base font-semibold text-foreground dark:text-foreground">
            Assunto <span className="text-primary dark:text-brand-300" aria-hidden="true">*</span>
          </label>
            <select
            id="contact-subject"
              aria-invalid={Boolean(fieldErrors.subject)}
              aria-describedby={fieldErrors.subject ? "contact-subject-error" : undefined}
            name="subject"
            defaultValue={courseContext?.initialSubject ?? ""}
            required
            disabled={isSubmitting}
            className="h-12 w-full rounded-lg border border-border bg-white dark:border-border dark:bg-background px-4 text-base text-foreground dark:text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted/60 dark:disabled:bg-muted"
          >
            <option value="" disabled>Selecione um assunto</option>
            {SUBJECT_OPTIONS.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
          {fieldErrors.subject && <p id="contact-subject-error" className="mt-2 text-base font-semibold text-brand-800 dark:text-brand-200">{fieldErrors.subject}</p>}
        </div>

        <div>
          <label htmlFor="contact-message" className="mb-2 block text-base font-semibold text-foreground dark:text-foreground">
            Mensagem <span className="text-primary dark:text-brand-300" aria-hidden="true">*</span>
          </label>
          <textarea
            id="contact-message"
              aria-invalid={Boolean(fieldErrors.message)}
              aria-describedby={fieldErrors.message ? "contact-message-error" : "contact-message-hint"}
            name="message"
            placeholder="Ex.: Quero inglês para entrevista de emprego. Estou no básico e consigo estudar à noite, menos terça e sábado."
            defaultValue={courseContext?.initialMessage ?? ""}
            required
            minLength={10}
            rows={6}
            disabled={isSubmitting}
            className="w-full resize-y rounded-lg border border-border bg-white dark:border-border dark:bg-background px-4 py-3 text-base leading-7 text-foreground dark:text-foreground outline-none transition placeholder:text-muted-foreground dark:placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted/60 dark:disabled:bg-muted"
          />
          {fieldErrors.message && <p id="contact-message-error" className="mt-2 text-base font-semibold text-brand-800 dark:text-brand-200">{fieldErrors.message}</p>}
          <p id="contact-message-hint" className="mt-2 text-base text-muted-foreground dark:text-muted-foreground">Mínimo de 10 caracteres. Uso seus dados só para responder este contato, conforme a <a href="/politica-privacidade" className="font-semibold underline underline-offset-4">política de privacidade</a>.</p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-6 py-3 text-base font-semibold text-white shadow-[3px_3px_0_rgba(11,31,58,0.22)] transition hover:bg-[#8F0E15] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                Enviando mensagem...
              </>
            ) : (
              <>
                <Send size={18} aria-hidden="true" />
                Enviar mensagem
              </>
            )}
          </button>
          <a
            href={CONTACT_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("contact_whatsapp_click", { placement: "contact-form" })}
            className="inline-flex min-h-11 items-center justify-center px-2 text-center text-base font-semibold text-primary underline-offset-4 transition hover:text-[#8F0E15] hover:underline focus:outline-none focus:ring-2 focus:ring-primary/30 sm:justify-start dark:text-brand-300"
          >
            Prefere WhatsApp? Fale diretamente
          </a>
        </div>

        {isSubmitting && (
          <p role="status" aria-live="polite" className="flex items-start gap-2 rounded-lg bg-primary/5 p-4 text-base text-brand-800 dark:bg-primary/15 dark:text-brand-200">
            <Loader2 size={18} className="mt-0.5 shrink-0 animate-spin" aria-hidden="true" />
            Enviando sua mensagem — ela chega direto para mim...
          </p>
        )}
        {!isSubmitting && status === "success" && (
          <p role="status" aria-live="polite" className="flex items-start gap-2 rounded-lg bg-success-50 p-4 text-base text-success-800 dark:bg-success-950/40 dark:text-success-200">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            Mensagem recebida — obrigado por escrever. Eu mesmo respondo, normalmente em até 24 horas úteis, no e-mail que você deixou. Se for urgente, me chama no WhatsApp.
          </p>
        )}
        {!isSubmitting && status === "error" && (
          <p id="contact-form-error" role="alert" className="flex items-start gap-2 rounded-lg bg-primary/5 p-4 text-base text-brand-800 dark:bg-primary/15 dark:text-brand-200">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            {errorMessage || "Não foi possível enviar sua mensagem. Confira os campos obrigatórios e tente novamente."}
          </p>
        )}
      </form>
    </div>
  );
}

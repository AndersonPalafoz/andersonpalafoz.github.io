/**
 * Brevo / Mailjet: só PREPARADO, nada envia neste pacote.
 * Ambos exigem cadastro, chave server-only, remetente/domínio verificado
 * (SPF/DKIM) e aprovação de Anderson no gate. O padrão é dry-run: monta
 * o payload e devolve sem rede. Nunca logar destinatário nem conteúdo.
 */
import { keyedEnabled, type Env } from "./config.ts";
import { cleanText } from "./http.ts";

export type EmailDraft = {
  to: string; subject: string; text: string; html?: string;
  /** Evita envio duplicado em retry (hash do chamador, sem PII). */
  idempotencyKey: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateDraft(draft: EmailDraft): string | null {
  if (!EMAIL.test(draft.to)) return "destinatario-invalido";
  if (!cleanText(draft.subject, 150)) return "assunto-vazio";
  if (!cleanText(draft.text, 5000)) return "texto-vazio";
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(draft.idempotencyKey)) return "chave-idempotencia-invalida";
  return null;
}

export function brevoPayload(draft: EmailDraft, env: Env = process.env) {
  return {
    sender: { email: env.BREVO_FROM_EMAIL, name: "Anderson Palafoz" },
    to: [{ email: draft.to }],
    subject: cleanText(draft.subject, 150),
    textContent: draft.text.slice(0, 20000),
    ...(draft.html ? { htmlContent: draft.html.slice(0, 100000) } : {}),
    headers: { "Idempotency-Key": draft.idempotencyKey },
  };
}

export function mailjetPayload(draft: EmailDraft, env: Env = process.env) {
  return {
    Messages: [{
      From: { Email: env.MAILJET_FROM_EMAIL, Name: "Anderson Palafoz" },
      To: [{ Email: draft.to }],
      Subject: cleanText(draft.subject, 150),
      TextPart: draft.text.slice(0, 20000),
      ...(draft.html ? { HTMLPart: draft.html.slice(0, 100000) } : {}),
      CustomID: draft.idempotencyKey,
    }],
  };
}

export type EmailPlan =
  | { status: "preparado-sem-enviar"; provider: "brevo" | "mailjet" | null; motivo: string }
  | { status: "invalido"; motivo: string };

/** Decide o provedor sem tocar a rede. Envio real é etapa futura aprovada. */
export function planEmail(draft: EmailDraft, env: Env = process.env): EmailPlan {
  const invalid = validateDraft(draft);
  if (invalid) return { status: "invalido", motivo: invalid };
  if (keyedEnabled("brevo", env)) {
    return { status: "preparado-sem-enviar", provider: "brevo",
      motivo: "Brevo configurado; envio aguarda aprovação final de Anderson." };
  }
  if (keyedEnabled("mailjet", env)) {
    return { status: "preparado-sem-enviar", provider: "mailjet",
      motivo: "Mailjet configurado; envio aguarda aprovação final de Anderson." };
  }
  return { status: "preparado-sem-enviar", provider: null,
    motivo: "Nenhum provedor cadastrado/ligado no gate; nada foi enviado." };
}

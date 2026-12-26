/**
 * Lote 5 (segurança 26/12/2026) — regras puras de LGPD/retenção.
 *
 * Os prazos abaixo são EXATAMENTE os já publicados na Política de
 * Privacidade (seção 12); este módulo só os torna executáveis e testáveis.
 * Nenhum prazo novo é inventado aqui: mudar um número exige mudar a
 * política publicada na mesma entrega.
 */

export const RETENTION = {
  /** Conta/perfil: até 12 meses após encerramento/última atividade. */
  accountAfterClosureMonths: 12,
  /** Dados acadêmicos: até 2 anos após conclusão/encerramento. */
  academicAfterCompletionMonths: 24,
  /** Registro mínimo de certificado: até 5 anos após a emissão. */
  certificateYears: 5,
  /** Speaking (áudio+transcrição): até 12 meses após o feedback. */
  speakingAfterFeedbackMonths: 12,
  /** Pagamentos/registros fiscais: até 5 anos após a transação. */
  fiscalYears: 5,
  /** Contato/teste de nível/experimental sem matrícula: 12 meses. */
  contactMonths: 12,
  /** Logs internos de segurança/administrativos: até 12 meses. */
  internalLogMonths: 12,
  /** Registros de acesso (Marco Civil, art. 15): 6 meses. */
  accessLogMonths: 6,
  /** Exportação interna CSV/planilha (cópia de trabalho): 30 dias. */
  internalExportDays: 30,
  /** Resposta substantiva a pedido do titular: 15 dias corridos. */
  requestResponseDays: 15,
  /** Confirmação de recebimento do pedido: 2 dias úteis. */
  requestAckBusinessDays: 2,
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export function monthsAgo(from: Date, months: number): Date {
  const date = new Date(from);
  date.setMonth(date.getMonth() - months);
  return date;
}

export function yearsAgo(from: Date, years: number): Date {
  return monthsAgo(from, years * 12);
}

export function daysAgo(from: Date, days: number): Date {
  return new Date(from.getTime() - days * DAY_MS);
}

/** Um registro retido (certificado/fiscal) ainda está dentro do prazo? */
export function isWithinRetention(
  eventAt: Date | null | undefined,
  years: number,
  now: Date = new Date(),
): boolean {
  if (!eventAt) return true; // sem data, não apaga por chute: fica para revisão
  return eventAt.getTime() > yearsAgo(now, years).getTime();
}

/** Prazo de resposta substantiva (15 dias corridos, seção 13 da política). */
export function requestDueAt(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + RETENTION.requestResponseDays * DAY_MS);
}

/** Confirmação de recebimento em até 2 dias úteis (seg–sex, sem feriados). */
export function requestAckDueAt(requestedAt: Date): Date {
  const date = new Date(requestedAt);
  let remaining = RETENTION.requestAckBusinessDays;
  while (remaining > 0) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) remaining -= 1;
  }
  return date;
}

export type LgpdRequestStatus =
  | "received"
  | "in_progress"
  | "completed"
  | "completed_with_retention"
  | "rejected_with_reason";

export const OPEN_LGPD_STATUSES: LgpdRequestStatus[] = ["received", "in_progress"];

export function isRequestOverdue(
  request: { status: string; dueAt: Date },
  now: Date = new Date(),
): boolean {
  return (
    (OPEN_LGPD_STATUSES as string[]).includes(request.status) &&
    request.dueAt.getTime() < now.getTime()
  );
}

/**
 * Conta-túmulo: quando certificado/pagamento dentro do prazo legal impede
 * apagar a linha de `users` (FK), a conta é anonimizada no lugar e só o
 * vínculo mínimo retido permanece. O prefixo no openId impede restauração
 * acidental pela lixeira e identifica a linha para a purga futura.
 */
export const TOMBSTONE_OPEN_ID_PREFIX = "deleted-lgpd:";

export function tombstoneOpenId(userId: number, randomSuffix: string): string {
  return `${TOMBSTONE_OPEN_ID_PREFIX}${userId}:${randomSuffix}`;
}

export function isTombstoneOpenId(openId: string | null | undefined): boolean {
  return Boolean(openId?.startsWith(TOMBSTONE_OPEN_ID_PREFIX));
}

export const ANONYMIZED_NAME = "Conta excluída";

/**
 * Remove ocorrências literais de identificadores (nome/e-mail/CPF/telefone)
 * de textos livres que precisam sobreviver anonimizados (logs, notas).
 * Não tenta adivinhar PII genérica: só apaga o que é do titular conhecido.
 */
export function scrubIdentifiers(
  text: string | null | undefined,
  identifiers: Array<string | null | undefined>,
): string | null {
  if (text == null) return null;
  let result = text;
  for (const identifier of identifiers) {
    const value = identifier?.trim();
    if (!value || value.length < 3) continue;
    result = result.split(value).join("[removido]");
    // Variante sem formatação (CPF/telefone só dígitos).
    const digits = value.replace(/\D/g, "");
    if (digits.length >= 8 && digits !== value) {
      result = result.split(digits).join("[removido]");
    }
  }
  return result;
}

/** Buckets Supabase conhecidos da plataforma (inventário do lote 5). */
export const KNOWN_STORAGE_BUCKETS = [
  "profile-avatars",
  "educational-images",
  "learning-audio",
  "certificates",
  "signed-certificates",
  "course-media",
  "certificate-templates",
] as const;

export type StorageTarget = { bucket: string; objectPath: string };

/**
 * Resolve uma referência persistida (URL pública/assinada do Supabase,
 * `bucket/caminho` ou caminho puro de bucket conhecido) para bucket+objeto.
 * URL externa (Drive, YouTube etc.) retorna null: exclusão de titular nunca
 * apaga arquivo de terceiro nem segue link arbitrário.
 */
export function parseStorageTarget(
  value: string | null | undefined,
  options: { defaultBucket?: string; supabaseOrigin?: string } = {},
): StorageTarget | null {
  const normalized = value?.trim();
  if (!normalized) return null;

  if (/^https?:\/\//i.test(normalized)) {
    let url: URL;
    try {
      url = new URL(normalized);
    } catch {
      return null;
    }
    if (options.supabaseOrigin && url.origin !== options.supabaseOrigin) {
      return null;
    }
    const match = url.pathname.match(
      /\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/,
    );
    if (!match) return null;
    const bucket = decodeURIComponent(match[1]);
    if (!(KNOWN_STORAGE_BUCKETS as readonly string[]).includes(bucket)) return null;
    const objectPath = decodeURIComponent(match[2]);
    return isSafeObjectPath(objectPath) ? { bucket, objectPath } : null;
  }

  const withoutLeadingSlash = normalized.replace(/^\/+/, "");
  for (const bucket of KNOWN_STORAGE_BUCKETS) {
    if (withoutLeadingSlash.startsWith(`${bucket}/`)) {
      const objectPath = withoutLeadingSlash.slice(bucket.length + 1);
      return isSafeObjectPath(objectPath) ? { bucket, objectPath } : null;
    }
  }
  if (options.defaultBucket && isSafeObjectPath(withoutLeadingSlash)) {
    return { bucket: options.defaultBucket, objectPath: withoutLeadingSlash };
  }
  return null;
}

function isSafeObjectPath(objectPath: string): boolean {
  return (
    objectPath.length > 0 &&
    !objectPath.startsWith("/") &&
    !objectPath.split("/").includes("..") &&
    !objectPath.includes("\\")
  );
}

/** Deduplica alvos de storage preservando a ordem. */
export function uniqueStorageTargets(targets: Array<StorageTarget | null>): StorageTarget[] {
  const seen = new Set<string>();
  const result: StorageTarget[] = [];
  for (const target of targets) {
    if (!target) continue;
    const key = `${target.bucket}/${target.objectPath}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(target);
  }
  return result;
}

/**
 * Inventário de exclusão por titular (Neon + buckets). Cada linha diz o
 * destino na exclusão definitiva; o teste de contrato confere que
 * lib/db.ts trata cada tabela listada como "apagar"/"anonimizar".
 */
export const USER_DELETION_INVENTORY = [
  { source: "users", action: "apagar-ou-tumulo-anonimizado" },
  { source: "password_reset_tokens", action: "apagar" },
  { source: "user_security_state", action: "apagar" },
  { source: "teacher_invites (e-mail do titular)", action: "apagar" },
  { source: "enrollments/progress/lessonProgress/userActivityProgress", action: "apagar" },
  { source: "speaking_attempts/writing_attempts/speaking_assistant_history", action: "apagar+bucket learning-audio" },
  { source: "attendances/course_offer_students/external_students", action: "apagar-presenca+anonimizar-ficha" },
  { source: "certificates", action: "reter-minimo-5-anos-sem-pdf-email-cpf" },
  { source: "course_purchases/manual_payments", action: "reter-fiscal-5-anos-sem-nota" },
  { source: "direct_messages/forum/material_comments/article_comments/course_reviews", action: "apagar" },
  { source: "contact_messages (e-mail do titular)", action: "apagar" },
  { source: "notifications/wishlist/lesson_notes/user_vocabulary/medals/gamification", action: "apagar" },
  { source: "event_logs/admin_audit_logs/admin_activity_logs", action: "anonimizar-identificadores" },
  { source: "media_assets (upload do titular, sem referência de terceiro)", action: "apagar+bucket" },
  { source: "profile-avatars (avatarUrl)", action: "bucket" },
  { source: "certificates/signed-certificates (PDFs)", action: "bucket" },
  { source: "Google Drive (links de curso/material)", action: "nao-apagar-conteudo-de-terceiro" },
] as const;

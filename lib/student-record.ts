import { getCourseContext, type CourseContextId } from "@/lib/course-contexts";

/**
 * Ficha única do aluno — lógica pura (sem banco).
 *
 * Um aluno pode aparecer como conta no site (users), aluno externo
 * (externalStudents) e matrícula de oferta (courseOfferStudents) em
 * vários contextos ao mesmo tempo. A ficha é UMA só: os registros são
 * unidos por vínculo explícito (userId, externalStudentId,
 * courseOfferStudentId) ou, sem conta, por e-mail + nome iguais.
 * Nada aqui inventa nota, cobrança ou dado real: pagamento só afirma o
 * que existe registro confirmado; o resto é rotulado como sem registro.
 */

export type StudentRecordKey = string;

export function studentRecordKey(input: {
  userId?: number | null;
  externalStudentId?: number | null;
  courseOfferStudentId?: number | null;
}): StudentRecordKey | null {
  if (input.userId) return `user-${input.userId}`;
  if (input.externalStudentId) return `external-${input.externalStudentId}`;
  if (input.courseOfferStudentId) return `offer-student-${input.courseOfferStudentId}`;
  return null;
}

export function parseStudentRecordKey(key: string | null | undefined): {
  kind: "user" | "external" | "offer-student";
  id: number;
} | null {
  const match = /^(user|external|offer-student)-(\d+)$/.exec((key ?? "").trim());
  if (!match) return null;
  const id = Number(match[2]);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return { kind: match[1] as "user" | "external" | "offer-student", id };
}

export function normalizeIdentityText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/** Chave de união sem conta: só une quando e-mail E nome batem. */
export function emailNameIdentity(email?: string | null, name?: string | null): string | null {
  const normalizedEmail = normalizeIdentityText(email);
  const normalizedName = normalizeIdentityText(name);
  if (!normalizedEmail || !normalizedName) return null;
  return `email-name:${normalizedEmail}|${normalizedName}`;
}

/** Union-find simples para agrupar registros do mesmo aluno. */
export class IdentityUnion {
  private parent = new Map<string, string>();

  private find(node: string): string {
    let root = node;
    while (this.parent.get(root) && this.parent.get(root) !== root) root = this.parent.get(root)!;
    let current = node;
    while (this.parent.get(current) && this.parent.get(current) !== root) {
      const next = this.parent.get(current)!;
      this.parent.set(current, root);
      current = next;
    }
    if (!this.parent.has(root)) this.parent.set(root, root);
    return root;
  }

  add(node: string) {
    if (!this.parent.has(node)) this.parent.set(node, node);
  }

  union(a: string, b: string) {
    this.add(a);
    this.add(b);
    const rootA = this.find(a);
    const rootB = this.find(b);
    if (rootA !== rootB) this.parent.set(rootB, rootA);
  }

  groupOf(node: string): string {
    this.add(node);
    return this.find(node);
  }
}

// ---------------------------------------------------------------- presença

export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: "Presente",
  absent: "Falta",
  late: "Atrasado",
  excused: "Justificado",
};

export function normalizeAttendanceStatus(value: unknown): AttendanceStatus | null {
  const raw = normalizeIdentityText(typeof value === "string" ? value : (value as { status?: unknown })?.status as string);
  if (["present", "presente", "p"].includes(raw)) return "present";
  if (["absent", "ausente", "falta", "faltou", "f"].includes(raw)) return "absent";
  if (["late", "atrasado", "atraso"].includes(raw)) return "late";
  if (["excused", "justified", "justificado", "justificada"].includes(raw)) return "excused";
  return null;
}

export interface AttendanceEntry {
  date: string;
  status: AttendanceStatus;
}

export interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  /** Presenças + atrasos sobre o total; null sem chamada registrada. */
  percent: number | null;
  entries: AttendanceEntry[];
}

export function summarizeAttendance(entries: AttendanceEntry[]): AttendanceSummary {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const count = (status: AttendanceStatus) => sorted.filter((e) => e.status === status).length;
  const present = count("present");
  const late = count("late");
  return {
    total: sorted.length,
    present,
    absent: count("absent"),
    late,
    excused: count("excused"),
    percent: sorted.length ? Math.round(((present + late) / sorted.length) * 1000) / 10 : null,
    entries: sorted,
  };
}

/** Lê o mapa JSON {studentId: status} gravado nas tabelas de chamada. */
export function attendanceEntryFromMap(
  attendanceData: string,
  date: string,
  studentIds: Array<number | null | undefined>,
): AttendanceEntry | null {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(attendanceData) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  for (const id of studentIds) {
    if (!id) continue;
    const status = normalizeAttendanceStatus(parsed[String(id)]);
    if (status) return { date, status };
  }
  return null;
}

// ------------------------------------------------------------------- notas

export interface GradeLike {
  score: string | number;
  maxScore?: string | number | null;
}

/** Média na escala 0–10 só com notas reais; sem nota, null (nunca sorteia). */
export function gradesAverage(grades: GradeLike[]): number | null {
  const values: number[] = [];
  for (const grade of grades) {
    const score = Number(String(grade.score).replace(",", "."));
    const max = Number(String(grade.maxScore ?? 10).replace(",", "."));
    if (Number.isFinite(score) && Number.isFinite(max) && max > 0) values.push((score / max) * 10);
  }
  if (!values.length) return null;
  return Math.round((values.reduce((sum, v) => sum + v, 0) / values.length) * 100) / 100;
}

// --------------------------------------------------------------- pagamento

export interface PaymentSummary {
  contextId: CourseContextId;
  priceLabel: string | null;
  statusLabel: string;
  detail: string;
  /** Só true com regra publicada vencida E nenhum pagamento confirmado registrado. */
  overdue: boolean;
  packageTotal: number | null;
  packageUsed: number | null;
  packageRemaining: number | null;
}

export function parsePackageSize(...texts: Array<string | null | undefined>): number | null {
  for (const text of texts) {
    const match = /\b(4|8)\s*(?:aulas?|lessons?)?\b/.exec(normalizeIdentityText(text));
    if (match && /pacote|package|aulas?/.test(normalizeIdentityText(text))) return Number(match[1]);
  }
  return null;
}

export interface ManualPaymentLike {
  paidAt: Date | string;
  amount?: string | number | null;
  method?: string | null;
}

export function paymentSummary(input: {
  contextId: CourseContextId;
  enrollmentStatus?: string | null;
  /** Compras Stripe confirmadas (fulfilledAt) deste aluno neste curso. */
  fulfilledAt: Array<Date | string | null | undefined>;
  /** Pagamentos manuais (Pix) registrados pelo professor na ficha. */
  manualPayments?: ManualPaymentLike[];
  presenceCount: number;
  offerName?: string | null;
  courseTitle?: string | null;
  today?: Date;
}): PaymentSummary {
  const context = getCourseContext(input.contextId);
  const today = input.today ?? new Date();
  const manual = (input.manualPayments ?? [])
    .map((payment) => ({ ...payment, date: new Date(payment.paidAt) }))
    .filter((payment) => !Number.isNaN(payment.date.getTime()))
    .sort((a, b) => b.date.getTime() - a.date.getTime());
  const fulfilled = [
    ...input.fulfilledAt
      .map((value) => (value ? new Date(value) : null))
      .filter((value): value is Date => Boolean(value && !Number.isNaN(value.getTime()))),
    ...manual.map((payment) => payment.date),
  ];
  const manualDetail = manual.length
    ? ` Pix manual registrado: ${manual
        .slice(0, 3)
        .map((payment) => {
          const amount = Number(String(payment.amount ?? "").replace(",", "."));
          const amountLabel = Number.isFinite(amount) && amount > 0
            ? amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
            : "valor não informado";
          return `${amountLabel} em ${payment.date.toLocaleDateString("pt-BR")}`;
        })
        .join("; ")}.`
    : "";
  const active = !input.enrollmentStatus || ["active", "ativo", "ativa"].includes(normalizeIdentityText(input.enrollmentStatus));
  const base = { contextId: input.contextId, priceLabel: context.priceLabel, overdue: false, packageTotal: null, packageUsed: null, packageRemaining: null };

  if (input.contextId === "experimental") {
    return { ...base, statusLabel: "Gratuita", detail: "Aula experimental online de cerca de 30 minutos, sem cobrança." };
  }
  if (context.context === "institucional") {
    const detail =
      input.contextId === "profici-isf"
        ? "Histórico de 2026: sem cobrança pelo site e sem apresentar o Anderson como professor atual."
        : input.contextId === "proemi"
          ? "Preparação de inscrição: nada é cobrado nem enviado pelo site."
          : "Contexto institucional: pagamento não é gerenciado pelo site.";
    return { ...base, statusLabel: "Sem cobrança pelo site", detail };
  }
  if (input.contextId === "turma-online") {
    const confirmedThisMonth = fulfilled.some(
      (date) => date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth(),
    );
    if (confirmedThisMonth) {
      return { ...base, statusLabel: "Pagamento confirmado no mês", detail: `Mensalidade com vencimento dia 10 e 5 dias de carência; há pagamento confirmado registrado neste mês.${manualDetail}` };
    }
    const overdue = active && today.getDate() > 15;
    return {
      ...base,
      overdue,
      statusLabel: overdue ? "Sem pagamento confirmado após a carência" : "Sem pagamento confirmado registrado",
      detail: overdue
        ? "Vencimento dia 10 com carência até o dia 15 e nenhum pagamento confirmado registrado no sistema. Confira antes de cobrar: Pix só aparece aqui depois de registrado na ficha."
        : "Mensalidade com vencimento dia 10 e 5 dias de carência. Nenhum pagamento confirmado registrado no sistema até agora.",
    };
  }
  if (input.contextId === "pacote-online" || input.contextId === "pacote-presencial") {
    const total = parsePackageSize(input.offerName, input.courseTitle);
    const used = Math.max(0, input.presenceCount);
    return {
      ...base,
      statusLabel: fulfilled.length ? "Pagamento confirmado registrado" : "Sem pagamento confirmado registrado",
      detail: (total
        ? `Saldo pelas presenças registradas nesta oferta: ${used} de ${total} aulas usadas. Validade de 6 meses.`
        : "Tamanho do pacote não identificado no nome da oferta/curso (esperado 4 ou 8 aulas); saldo não calculado para não inventar número.") + manualDetail,
      packageTotal: total,
      packageUsed: total ? used : null,
      packageRemaining: total ? Math.max(0, total - used) : null,
    };
  }
  return {
    ...base,
    statusLabel: fulfilled.length ? "Pagamento confirmado registrado" : "Sem pagamento confirmado registrado",
    detail: `${context.priceLabel ?? "Valor publicado"} por aula de 1h. Remarcação com 24h.${manualDetail || " Pix só aparece aqui depois de registrado na ficha."}`,
  };
}

// ----------------------------------------------------------------- filtros

export interface StudentRecordSummaryLike {
  key: string;
  name: string;
  email: string | null;
  studentIdNumber: string | null;
  status: string;
  contextIds: CourseContextId[];
  turmaKeys: string[];
  paymentOverdue: boolean;
  certificatePending: boolean;
  lastActivityAt: string | null;
}

export interface StudentRecordFilters {
  query?: string;
  turmaKey?: string;
  contextId?: string;
  status?: string;
  paymentOverdue?: boolean;
  certificatePending?: boolean;
  /** "7" | "30" | "90" = sem atividade há mais de N dias; "never" = nunca. */
  inactive?: string;
  today?: Date;
}

export function applyStudentRecordFilters<T extends StudentRecordSummaryLike>(records: T[], filters: StudentRecordFilters): T[] {
  const query = normalizeIdentityText(filters.query);
  const today = filters.today ?? new Date();
  return records.filter((record) => {
    if (query) {
      const haystack = normalizeIdentityText(`${record.name} ${record.email ?? ""} ${record.studentIdNumber ?? ""}`);
      if (!haystack.includes(query)) return false;
    }
    if (filters.turmaKey && !record.turmaKeys.includes(filters.turmaKey)) return false;
    if (filters.contextId && !record.contextIds.includes(filters.contextId as CourseContextId)) return false;
    if (filters.status && normalizeIdentityText(record.status) !== normalizeIdentityText(filters.status)) return false;
    if (filters.paymentOverdue && !record.paymentOverdue) return false;
    if (filters.certificatePending && !record.certificatePending) return false;
    if (filters.inactive) {
      if (filters.inactive === "never") {
        if (record.lastActivityAt) return false;
      } else {
        const days = Number(filters.inactive);
        if (Number.isFinite(days) && days > 0) {
          if (!record.lastActivityAt) return true;
          const diffDays = (today.getTime() - new Date(record.lastActivityAt).getTime()) / 86_400_000;
          if (diffDays < days) return false;
        }
      }
    }
    return true;
  });
}

// --------------------------------------------------------------------- CSV

export function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const escape = (value: string | number | null | undefined) => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [headers, ...rows].map((row) => row.map(escape).join(";")).join("\r\n") + "\r\n";
}

/** Parser CSV simples (aspas, ; ou ,) para importação com preview. */
export function parseCsv(text: string): Array<Record<string, string>> {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    if (inQuotes) {
      if (char === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') inQuotes = false;
      else cell += char;
    } else if (char === '"') inQuotes = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  if (rows.length < 2) return [];
  const headers = rows[0].map((header) => header.trim());
  return rows.slice(1).map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? "").trim()])),
  );
}

// -------------------------------------------------------------- importação

export type ImportKind = "alunos" | "presenca" | "notas";

export interface ImportRowError {
  row: number;
  message: string;
}

export interface ValidatedImportRow {
  row: number;
  name: string;
  email: string | null;
  studentIdNumber: string | null;
  phone: string | null;
  status: string | null;
  date: string | null;
  attendanceStatus: AttendanceStatus | null;
  assessmentTitle: string | null;
  score: string | null;
  maxScore: string | null;
  feedback: string | null;
}

function pick(row: Record<string, unknown>, aliases: string[]): string {
  const byNormalized = new Map(Object.entries(row).map(([key, value]) => [normalizeIdentityText(key), value]));
  for (const alias of aliases) {
    const value = byNormalized.get(normalizeIdentityText(alias));
    if (value !== undefined && value !== null && String(value).trim() !== "") return String(value).trim();
  }
  return "";
}

export function normalizeImportDate(value: string): string | null {
  const text = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  const parts = iso ? [iso[1], iso[2], iso[3]] : br ? [br[3], br[2], br[1]] : null;
  if (!parts) return null;
  const date = new Date(`${parts[0]}-${parts[1]}-${parts[2]}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== `${parts[0]}-${parts[1]}-${parts[2]}`) return null;
  return `${parts[0]}-${parts[1]}-${parts[2]}`;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Valida linhas de importação ANTES de gravar (preview). Não grava nada;
 * a gravação revalida no servidor com esta mesma função.
 */
export function validateImportRows(
  kind: ImportKind,
  rawRows: Array<Record<string, unknown>>,
): { valid: ValidatedImportRow[]; errors: ImportRowError[] } {
  const valid: ValidatedImportRow[] = [];
  const errors: ImportRowError[] = [];
  if (rawRows.length > 1000) {
    return { valid: [], errors: [{ row: 0, message: "A importação excede o limite de 1.000 linhas por arquivo." }] };
  }
  const seen = new Set<string>();

  rawRows.forEach((raw, index) => {
    const rowNumber = index + 2; // linha 1 é o cabeçalho
    const name = pick(raw, ["nome", "nome completo", "name", "aluno"]);
    const email = pick(raw, ["email", "e-mail", "e_mail"]).toLowerCase() || null;
    const studentIdNumber = pick(raw, ["matricula", "matrícula", "studentIdNumber", "registro", "id"]) || null;
    const base: ValidatedImportRow = {
      row: rowNumber,
      name,
      email,
      studentIdNumber,
      phone: pick(raw, ["telefone", "celular", "phone", "whatsapp"]) || null,
      status: pick(raw, ["status", "situacao", "situação"]) || null,
      date: null,
      attendanceStatus: null,
      assessmentTitle: null,
      score: null,
      maxScore: null,
      feedback: pick(raw, ["feedback", "observacao", "observação", "comentario", "comentário"]) || null,
    };
    const fail = (message: string) => errors.push({ row: rowNumber, message });

    if (!name && !email && !studentIdNumber) return fail("Informe nome, e-mail ou matrícula para identificar o aluno.");
    if (email && !EMAIL_RE.test(email)) return fail(`E-mail inválido: ${email}`);
    if (name.length > 180 || (email?.length ?? 0) > 320) return fail("Nome ou e-mail acima do tamanho permitido.");

    if (kind === "presenca") {
      const date = normalizeImportDate(pick(raw, ["data", "date", "dia"]));
      if (!date) return fail("Data inválida: use AAAA-MM-DD ou DD/MM/AAAA.");
      const status = normalizeAttendanceStatus(pick(raw, ["presenca", "presença", "status", "frequencia", "frequência"]));
      if (!status) return fail("Status de presença inválido: use presente, falta, atrasado ou justificado.");
      base.date = date;
      base.attendanceStatus = status;
    }

    if (kind === "notas") {
      const title = pick(raw, ["avaliacao", "avaliação", "assessmentTitle", "prova", "atividade", "titulo", "título"]);
      if (!title) return fail("Informe o título da avaliação.");
      const scoreText = pick(raw, ["nota", "score", "pontos"]).replace(",", ".");
      const maxText = (pick(raw, ["nota maxima", "nota máxima", "maxScore", "maximo", "máximo"]) || "10").replace(",", ".");
      const score = Number(scoreText);
      const max = Number(maxText);
      if (!scoreText || !Number.isFinite(score) || !Number.isFinite(max) || max <= 0 || score < 0 || score > max) {
        return fail("Nota inválida: deve ser número entre 0 e a nota máxima.");
      }
      const rawDate = pick(raw, ["data", "date"]);
      if (rawDate && !normalizeImportDate(rawDate)) return fail("Data da avaliação inválida: use AAAA-MM-DD ou DD/MM/AAAA.");
      base.assessmentTitle = title.slice(0, 180);
      base.score = String(score);
      base.maxScore = String(max);
      base.date = rawDate ? normalizeImportDate(rawDate) : null;
    }

    const duplicateKey = `${kind}|${email ?? normalizeIdentityText(name)}|${base.date ?? ""}|${base.assessmentTitle ?? ""}`;
    if (seen.has(duplicateKey)) return fail("Linha duplicada dentro do arquivo.");
    seen.add(duplicateKey);
    valid.push(base);
  });

  return { valid, errors };
}

export const ANDERSON_WHATSAPP_DISPLAY = "71 99122-2257";
export const ANDERSON_WHATSAPP_URL = "https://wa.me/5571991222257";

export function whatsappUrlForPhone(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  const withCountry = digits.startsWith("55") ? digits : `55${digits}`;
  return `https://wa.me/${withCountry}`;
}

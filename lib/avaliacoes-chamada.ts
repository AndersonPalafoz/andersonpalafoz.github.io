// Validação compartilhada de avaliações (activities) e chamada/presença.
// Fonte única para as rotas /api/admin/activities, /api/admin/attendance e
// /api/admin/sessions: antes cada rota validava de um jeito — tipo inválido
// virava erro 500 do enum, data inválida gravava Invalid Date, presença
// "absent" nascia com present=true (default da coluna) e aluno duplicado na
// mesma chamada gerava dois registros.

export const ACTIVITY_TYPES = ["quiz", "exercise", "assignment", "speaking", "listening", "writing"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ATTENDANCE_STATUSES = ["present", "absent", "late", "justified"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const SESSION_MODALITIES = ["individual", "group", "hybrid"] as const;
export const SESSION_STATUSES = ["scheduled", "completed", "cancelled"] as const;

export function isActivityType(value: unknown): value is ActivityType {
  return typeof value === "string" && (ACTIVITY_TYPES as readonly string[]).includes(value);
}

export function isAttendanceStatus(value: unknown): value is AttendanceStatus {
  return typeof value === "string" && (ATTENDANCE_STATUSES as readonly string[]).includes(value);
}

/** present é derivado do status, nunca independente (absent/justified = false; late conta como presença). */
export function attendancePresentFlag(status: AttendanceStatus): boolean {
  return status === "present" || status === "late";
}

export function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

/** Texto visível do enunciado; imagem sozinha também é enunciado válido. */
export function assessmentDescriptionHasContent(html: string): boolean {
  if (/<img\b[^>]*\bsrc\s*=\s*["'][^"']+["']/i.test(html)) return true;
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .trim();
  return text.length > 0;
}

export interface ParsedActivityPayload {
  courseId: number;
  title: string;
  description: string;
  type: ActivityType;
  dueDate: Date | null;
  lessonId: number | null;
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseActivityPayload(body: unknown): ParseResult<ParsedActivityPayload> {
  if (!body || typeof body !== "object") return { ok: false, error: "Dados da avaliação inválidos." };
  const input = body as Record<string, unknown>;
  if (!isPositiveInt(input.courseId)) return { ok: false, error: "Selecione um curso válido." };
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title) return { ok: false, error: "Informe o título da avaliação." };
  if (title.length > 255) return { ok: false, error: "O título deve ter no máximo 255 caracteres." };
  const description = typeof input.description === "string" ? input.description : "";
  if (!assessmentDescriptionHasContent(description)) {
    return { ok: false, error: "Escreva o enunciado ou insira uma imagem na avaliação." };
  }
  if (!isActivityType(input.type)) return { ok: false, error: "Tipo de avaliação inválido." };
  let dueDate: Date | null = null;
  if (input.dueDate !== undefined && input.dueDate !== null && input.dueDate !== "") {
    if (typeof input.dueDate !== "string") return { ok: false, error: "Prazo inválido." };
    dueDate = new Date(input.dueDate);
    if (Number.isNaN(dueDate.getTime())) return { ok: false, error: "Prazo inválido." };
  }
  let lessonId: number | null = null;
  if (input.lessonId !== undefined && input.lessonId !== null) {
    if (!isPositiveInt(input.lessonId)) return { ok: false, error: "Aula vinculada inválida." };
    lessonId = input.lessonId;
  }
  return { ok: true, value: { courseId: input.courseId, title, description, type: input.type, dueDate, lessonId } };
}

export interface ParsedAttendanceRecord {
  studentId: number;
  status: AttendanceStatus;
  notes: string | null;
}

/** Lista de presença: valida status/aluno e rejeita aluno duplicado. */
export function parseAttendanceRecords(value: unknown, max: number): ParseResult<ParsedAttendanceRecord[]> {
  if (value === undefined || value === null) return { ok: true, value: [] };
  if (!Array.isArray(value)) return { ok: false, error: "Lista de presença inválida." };
  if (value.length > max) return { ok: false, error: `Registre no máximo ${max} presenças por sessão.` };
  const seen = new Set<number>();
  const records: ParsedAttendanceRecord[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return { ok: false, error: "Registro de presença inválido." };
    const record = item as Record<string, unknown>;
    if (!isPositiveInt(record.studentId) || !isAttendanceStatus(record.status)) {
      return { ok: false, error: "Registro de presença inválido." };
    }
    if (seen.has(record.studentId)) {
      return { ok: false, error: "A lista de presença tem aluno repetido. Confira a chamada." };
    }
    seen.add(record.studentId);
    const notes = typeof record.notes === "string" ? record.notes.trim() : "";
    if (notes.length > 2000) return { ok: false, error: "A anotação da presença deve ter no máximo 2000 caracteres." };
    records.push({ studentId: record.studentId, status: record.status, notes: notes || null });
  }
  return { ok: true, value: records };
}

export interface ParsedSessionFields {
  title: string;
  scheduledAt: Date;
  durationMinutes: number;
  modality: (typeof SESSION_MODALITIES)[number];
  status: (typeof SESSION_STATUSES)[number];
}

export function parseSessionFields(
  body: unknown,
  defaults: { modality?: string; status?: string } = {},
): ParseResult<ParsedSessionFields> {
  if (!body || typeof body !== "object") return { ok: false, error: "Dados da sessão inválidos." };
  const input = body as Record<string, unknown>;
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title) return { ok: false, error: "Informe o título da sessão/aula." };
  if (title.length > 255) return { ok: false, error: "O título deve ter no máximo 255 caracteres." };
  const scheduledAt = typeof input.scheduledAt === "string" ? new Date(input.scheduledAt) : new Date(Number.NaN);
  if (Number.isNaN(scheduledAt.getTime())) return { ok: false, error: "Data e hora da sessão inválidas." };
  let durationMinutes = 60;
  if (input.durationMinutes !== undefined && input.durationMinutes !== null && input.durationMinutes !== "") {
    const parsed = Number(input.durationMinutes);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 24 * 60) {
      return { ok: false, error: "A duração deve ficar entre 1 e 1440 minutos." };
    }
    durationMinutes = parsed;
  }
  const modality = (input.modality ?? defaults.modality ?? "group") as string;
  if (!(SESSION_MODALITIES as readonly string[]).includes(modality)) {
    return { ok: false, error: "Modalidade da sessão inválida." };
  }
  const status = (input.status ?? defaults.status ?? "scheduled") as string;
  if (!(SESSION_STATUSES as readonly string[]).includes(status)) {
    return { ok: false, error: "Status da sessão inválido." };
  }
  return {
    ok: true,
    value: {
      title,
      scheduledAt,
      durationMinutes,
      modality: modality as ParsedSessionFields["modality"],
      status: status as ParsedSessionFields["status"],
    },
  };
}

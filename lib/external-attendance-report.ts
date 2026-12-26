import {
  normalizeAttendanceStatus,
  normalizeExcusedAttendancePolicy,
  type ExcusedAttendancePolicy,
} from "@/lib/attendance-rule";

/**
 * Achata a chamada das turmas externas (mapa JSON por aluno) para o
 * relatório geral de chamada/frequência.
 *
 * A mesma chamada pode existir em duas fontes durante a migração
 * (tabela legada da turma externa e tabela da oferta vinculada).
 * A deduplicação é por turma + data + aluno, preferindo a oferta
 * vinculada (fonte atual), para a frequência não contar em dobro —
 * e cada registro carrega a política da sua turma, para a justificada
 * neutra sair do denominador também no relatório do admin.
 */

export interface ExternalAttendanceClassInput {
  id: number;
  className: string;
  courseName: string | null;
  excusedPolicy?: unknown;
}

export interface ExternalAttendanceStudentInput {
  /** Chave estável do aluno dentro da turma (id externo ou da oferta). */
  key: string;
  name: string | null;
  email: string | null;
}

export interface ExternalAttendanceRowInput {
  id: number;
  externalClassId: number;
  date: string;
  attendanceData: string;
  /** "offer" (oferta vinculada, atual) vence "legacy" na deduplicação. */
  source: "offer" | "legacy";
  /**
   * Mapa do id gravado no JSON para a chave estável do aluno.
   * Sem mapa, o próprio id gravado é a chave.
   */
  studentKeyByStoredId?: ReadonlyMap<string, string>;
}

export interface ExternalAttendanceReportRecord {
  source: "external";
  attendanceId: number;
  studentId: number;
  sessionId: number;
  offerId: null;
  externalClassId: number;
  sessionTitle: string;
  scheduledAt: string;
  courseTitle: string;
  studentName: string | null;
  studentEmail: string | null;
  /** Status normalizado no vocabulário do relatório ("justified"). */
  status: string;
  notes: string | null;
  excusedPolicy: ExcusedAttendancePolicy;
}

function entryStatusAndNotes(value: unknown): { status: string; notes: string | null } | null {
  const rawStatus = typeof value === "string"
    ? value
    : (value as { status?: unknown } | null)?.status;
  const normalized = normalizeAttendanceStatus(rawStatus);
  if (!normalized) return null;
  const entry = (value && typeof value === "object" ? value : {}) as {
    note?: unknown;
    notes?: unknown;
    justification?: unknown;
  };
  const note = [entry.note, entry.notes, entry.justification]
    .find((item): item is string => typeof item === "string" && item.trim().length > 0);
  return {
    status: normalized === "excused" ? "justified" : normalized,
    notes: note?.trim() ?? null,
  };
}

export function flattenExternalAttendanceForReport(
  classes: readonly ExternalAttendanceClassInput[],
  studentsByClass: ReadonlyMap<number, ReadonlyMap<string, ExternalAttendanceStudentInput>>,
  rows: readonly ExternalAttendanceRowInput[],
): ExternalAttendanceReportRecord[] {
  const classById = new Map(classes.map((item) => [item.id, item]));
  const byKey = new Map<string, ExternalAttendanceReportRecord & { priority: number }>();

  for (const row of rows) {
    const classItem = classById.get(row.externalClassId);
    if (!classItem) continue;
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(row.attendanceData || "{}") as Record<string, unknown>;
    } catch {
      continue;
    }
    const students = studentsByClass.get(row.externalClassId);
    for (const [storedId, value] of Object.entries(parsed)) {
      const entry = entryStatusAndNotes(value);
      if (!entry) continue;
      const studentKey = row.studentKeyByStoredId?.get(storedId) ?? storedId;
      const student = students?.get(studentKey);
      if (!student) continue;
      const dedupeKey = `${row.externalClassId}:${row.date}:${studentKey}`;
      const priority = row.source === "offer" ? 2 : 1;
      const existing = byKey.get(dedupeKey);
      if (existing && existing.priority >= priority) continue;
      const numericStudentId = Number(studentKey.replace(/\D/g, ""));
      byKey.set(dedupeKey, {
        priority,
        source: "external",
        attendanceId: row.id,
        studentId: Number.isFinite(numericStudentId) ? numericStudentId : 0,
        sessionId: row.id,
        offerId: null,
        externalClassId: row.externalClassId,
        sessionTitle: `Chamada externa — ${classItem.className}`,
        scheduledAt: `${row.date}T12:00:00`,
        courseTitle: `${classItem.courseName || "Turma externa"} · ${classItem.className} (externa)`,
        studentName: student.name,
        studentEmail: student.email,
        status: entry.status,
        notes: entry.notes,
        excusedPolicy: normalizeExcusedAttendancePolicy(classItem.excusedPolicy),
      });
    }
  }

  return [...byKey.values()]
    .map(({ priority: _priority, ...record }) => record)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)
      || (a.studentName || "").localeCompare(b.studentName || ""));
}

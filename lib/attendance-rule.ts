/**
 * Fonte única da regra de frequência do site (22/12/2026).
 *
 * Decisão de Anderson em 22/12/2026: justificado conta como falta.
 * Presente e atrasado contam como presença. O percentual de frequência é
 * (presentes + atrasados) / total de chamadas; o percentual de faltas é
 * (faltas + justificadas) / total de chamadas.
 *
 * Ficha única, boletim, portal do aluno externo e relatório do professor
 * devem calcular por aqui — nada de fórmula própria por tela.
 */

export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: "Presente",
  absent: "Falta",
  late: "Atrasado",
  excused: "Justificado",
};

export const ATTENDANCE_RULE_LABEL =
  "Frequência: presente e atrasado contam como presença; justificado conta como falta.";

function normalizeRaw(value: unknown): string {
  const raw = typeof value === "string" ? value : (value as { status?: unknown } | null)?.status;
  return typeof raw === "string"
    ? raw.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase()
    : "";
}

/** Aceita os status gravados nas três trilhas (excused × justified) e pt-BR. */
export function normalizeAttendanceStatus(value: unknown): AttendanceStatus | null {
  const raw = normalizeRaw(value);
  if (["present", "presente", "p"].includes(raw)) return "present";
  if (["absent", "ausente", "falta", "faltou", "f"].includes(raw)) return "absent";
  if (["late", "atrasado", "atraso"].includes(raw)) return "late";
  if (["excused", "justified", "justificado", "justificada"].includes(raw)) return "excused";
  return null;
}

export interface AttendanceCounts {
  present: number;
  absent: number;
  late: number;
  excused: number;
}

export interface AttendanceRates extends AttendanceCounts {
  /** Chamadas registradas, incluindo justificadas. */
  total: number;
  /** Denominador do percentual: todas as chamadas, incluindo justificadas. */
  countedTotal: number;
  /** (presentes + atrasados) / countedTotal; null sem chamada. */
  attendancePercent: number | null;
  /** (faltas + justificadas) / countedTotal; null sem chamada. */
  absencePercent: number | null;
}

const round1 = (percent: number) => Math.round(percent * 10) / 10;

export function attendanceRates(counts: Partial<AttendanceCounts> & { total?: number }): AttendanceRates {
  const present = Math.max(0, counts.present ?? 0);
  const late = Math.max(0, counts.late ?? 0);
  const absent = Math.max(0, counts.absent ?? 0);
  const excused = Math.max(0, counts.excused ?? 0);
  // `total` legado (quando só ele e as faltas são conhecidos): as presenças
  // são o restante, sem inventar justificadas.
  const legacyPresent = counts.present === undefined && counts.late === undefined && counts.total !== undefined
    ? Math.max(0, counts.total - absent - excused)
    : present;
  const countedTotal = legacyPresent + late + absent + excused;
  return {
    present: legacyPresent,
    absent,
    late,
    excused,
    total: countedTotal,
    countedTotal,
    attendancePercent: countedTotal ? round1(((legacyPresent + late) / countedTotal) * 100) : null,
    absencePercent: countedTotal ? round1(((absent + excused) / countedTotal) * 100) : null,
  };
}

export function countAttendanceStatuses(statuses: Iterable<unknown>): AttendanceRates {
  const counts: AttendanceCounts = { present: 0, absent: 0, late: 0, excused: 0 };
  for (const value of statuses) {
    const status = normalizeAttendanceStatus(value);
    if (status) counts[status] += 1;
  }
  return attendanceRates(counts);
}

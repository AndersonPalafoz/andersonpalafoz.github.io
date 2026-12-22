/**
 * Fonte única da regra de frequência do site (22/12/2026).
 *
 * Regra congelada a partir do resumo de turmas externas, que já era a
 * referência: falta justificada NÃO conta como falta e NÃO entra no
 * denominador. Presente e atrasado contam como presença. O percentual é
 * (presentes + atrasados) / (presentes + atrasados + faltas).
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
  "Frequência: presente e atrasado contam como presença; falta justificada não conta como falta nem entra no percentual.";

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
  /** Denominador do percentual: total sem as justificadas. */
  countedTotal: number;
  /** (presentes + atrasados) / countedTotal; null sem chamada contável. */
  attendancePercent: number | null;
  /** faltas / countedTotal; null sem chamada contável. */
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
  const countedTotal = legacyPresent + late + absent;
  return {
    present: legacyPresent,
    absent,
    late,
    excused,
    total: countedTotal + excused,
    countedTotal,
    attendancePercent: countedTotal ? round1(((legacyPresent + late) / countedTotal) * 100) : null,
    absencePercent: countedTotal ? round1((absent / countedTotal) * 100) : null,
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

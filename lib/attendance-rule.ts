/**
 * Fonte única da regra de frequência do site.
 *
 * Presente e atrasado contam como presença. A falta justificada é
 * configurável por turma/curso (decisão de Anderson em 26/12/2026: "os 2"):
 * - "absence" (padrão, regra vigente desde 22/12/2026): justificada conta
 *   como falta e entra no denominador.
 * - "neutral": justificada é neutra, não pune e sai do denominador.
 *
 * Ficha única, boletim, portal do aluno e relatório do professor devem
 * calcular por aqui, passando a política da turma/curso — nada de fórmula
 * própria por tela.
 */

export type AttendanceStatus = "present" | "absent" | "late" | "excused";
export type ExcusedAttendancePolicy = "absence" | "neutral";

/** Padrão claro: sem configuração, justificada conta como falta. */
export const DEFAULT_EXCUSED_ATTENDANCE_POLICY: ExcusedAttendancePolicy = "absence";

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: "Presente",
  absent: "Falta",
  late: "Atrasado",
  excused: "Justificado",
};

export const EXCUSED_POLICY_LABELS: Record<ExcusedAttendancePolicy, string> = {
  absence: "Justificada conta como falta (padrão)",
  neutral: "Justificada neutra, sem punir",
};

export function normalizeExcusedAttendancePolicy(value: unknown): ExcusedAttendancePolicy {
  const raw = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (["neutral", "neutra", "neutro", "sem_punir", "sem-punir"].includes(raw)) return "neutral";
  return DEFAULT_EXCUSED_ATTENDANCE_POLICY;
}

export function isExcusedAttendancePolicy(value: unknown): value is ExcusedAttendancePolicy {
  return value === "absence" || value === "neutral";
}

export function attendanceRuleLabel(policy: unknown = DEFAULT_EXCUSED_ATTENDANCE_POLICY): string {
  return normalizeExcusedAttendancePolicy(policy) === "neutral"
    ? "Frequência: presente e atrasado contam como presença; justificada é neutra e sai do cálculo."
    : "Frequência: presente e atrasado contam como presença; justificada conta como falta.";
}

export const ATTENDANCE_RULE_LABEL = attendanceRuleLabel();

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
  /** Denominador: exclui justificadas só na política neutra. */
  countedTotal: number;
  excusedPolicy: ExcusedAttendancePolicy;
  /** (presentes + atrasados) / countedTotal; null sem chamada contável. */
  attendancePercent: number | null;
  /** Faltas (+ justificadas no padrão) / countedTotal; null sem contável. */
  absencePercent: number | null;
}

const round1 = (percent: number) => Math.round(percent * 10) / 10;

export function attendanceRates(
  counts: Partial<AttendanceCounts> & { total?: number },
  policy: unknown = DEFAULT_EXCUSED_ATTENDANCE_POLICY,
): AttendanceRates {
  const excusedPolicy = normalizeExcusedAttendancePolicy(policy);
  const present = Math.max(0, counts.present ?? 0);
  const late = Math.max(0, counts.late ?? 0);
  const absent = Math.max(0, counts.absent ?? 0);
  const excused = Math.max(0, counts.excused ?? 0);
  // `total` legado (quando só ele e as faltas são conhecidos): as presenças
  // são o restante, sem inventar justificadas.
  const legacyPresent = counts.present === undefined && counts.late === undefined && counts.total !== undefined
    ? Math.max(0, counts.total - absent - excused)
    : present;
  const total = legacyPresent + late + absent + excused;
  const countedTotal = excusedPolicy === "neutral" ? total - excused : total;
  const absenceCount = excusedPolicy === "neutral" ? absent : absent + excused;
  return {
    present: legacyPresent,
    absent,
    late,
    excused,
    total,
    countedTotal,
    excusedPolicy,
    attendancePercent: countedTotal ? round1(((legacyPresent + late) / countedTotal) * 100) : null,
    absencePercent: countedTotal ? round1((absenceCount / countedTotal) * 100) : null,
  };
}

export function countAttendanceStatuses(
  statuses: Iterable<unknown>,
  policy: unknown = DEFAULT_EXCUSED_ATTENDANCE_POLICY,
): AttendanceRates {
  const counts: AttendanceCounts = { present: 0, absent: 0, late: 0, excused: 0 };
  for (const value of statuses) {
    const status = normalizeAttendanceStatus(value);
    if (status) counts[status] += 1;
  }
  return attendanceRates(counts, policy);
}

/**
 * Agrega registros de turmas com políticas diferentes (ex.: relatório geral):
 * cada justificada entra ou sai do denominador conforme a sua turma.
 */
export function countAttendanceByPolicy(
  entries: Iterable<{ status: unknown; excusedPolicy?: unknown }>,
): AttendanceRates & { policies: ExcusedAttendancePolicy[] } {
  const counts: AttendanceCounts = { present: 0, absent: 0, late: 0, excused: 0 };
  const policies = new Set<ExcusedAttendancePolicy>();
  let neutralExcused = 0;
  for (const entry of entries) {
    const status = normalizeAttendanceStatus(entry.status);
    if (!status) continue;
    counts[status] += 1;
    const policy = normalizeExcusedAttendancePolicy(entry.excusedPolicy);
    policies.add(policy);
    if (status === "excused" && policy === "neutral") neutralExcused += 1;
  }
  const total = counts.present + counts.late + counts.absent + counts.excused;
  const countedTotal = total - neutralExcused;
  const absenceCount = counts.absent + counts.excused - neutralExcused;
  return {
    ...counts,
    total,
    countedTotal,
    excusedPolicy: policies.size === 1 ? [...policies][0] : DEFAULT_EXCUSED_ATTENDANCE_POLICY,
    policies: [...policies],
    attendancePercent: countedTotal ? round1(((counts.present + counts.late) / countedTotal) * 100) : null,
    absencePercent: countedTotal ? round1((absenceCount / countedTotal) * 100) : null,
  };
}

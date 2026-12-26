import { countAttendanceStatuses } from "@/lib/attendance-rule";

export interface AcademicGradePoint {
  score: number | null;
  occurredAt: Date | string | null;
}

export interface AcademicAttendancePoint {
  status: string;
  occurredAt: Date | string | null;
}

export interface AcademicTimelinePoint {
  month: string;
  monthKey: string;
  averageGrade: number | null;
  gradeCount: number;
  attendanceRate: number | null;
  attendancePresent: number;
  attendanceTotal: number;
}

function monthKey(date: Date | string | null) {
  if (!date) return null;
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return null;
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key: string) {
  const [year, month] = key.split("-");
  return new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" })
    .format(new Date(Date.UTC(Number(year), Number(month) - 1, 1)))
    .replace(".", "")
    .replace(" de ", " ");
}

export function buildAcademicTimeline(grades: AcademicGradePoint[], attendance: AcademicAttendancePoint[], excusedPolicy?: unknown): AcademicTimelinePoint[] {
  const seriesMap = new Map<string, { grades: number[]; statuses: string[] }>();
  for (const row of grades) {
    const key = monthKey(row.occurredAt);
    if (!key || row.score === null) continue;
    const current = seriesMap.get(key) || { grades: [], statuses: [] };
    current.grades.push(Number(row.score));
    seriesMap.set(key, current);
  }
  for (const row of attendance) {
    const key = monthKey(row.occurredAt);
    if (!key) continue;
    const current = seriesMap.get(key) || { grades: [], statuses: [] };
    current.statuses.push(row.status);
    seriesMap.set(key, current);
  }

  return Array.from(seriesMap.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => {
    const rates = countAttendanceStatuses(value.statuses, excusedPolicy);
    return {
      month: monthLabel(key),
      monthKey: key,
      averageGrade: value.grades.length ? Math.round((value.grades.reduce((sum, score) => sum + score, 0) / value.grades.length) * 10) / 10 : null,
      gradeCount: value.grades.length,
      attendanceRate: rates.attendancePercent === null ? null : Math.round(rates.attendancePercent),
      attendancePresent: rates.present + rates.late,
      attendanceTotal: rates.countedTotal,
    };
  });
}

import { describe, expect, it } from "vitest";
import { attendanceRates, attendanceRuleLabel, countAttendanceByPolicy, countAttendanceStatuses, normalizeAttendanceStatus, normalizeExcusedAttendancePolicy } from "@/lib/attendance-rule";
import { summarizeAttendance } from "@/lib/student-record";
import { summarizeStudentAttendance } from "@/lib/external-academic-summary";
import { calculateAcademicOutcome } from "@/lib/academic-grading";

// Fixtures fictícias — nenhum dado real de aluno.
describe("regra única de frequência", () => {
  it("justificado conta como falta (decisão de Anderson em 22/12/2026)", () => {
    const rates = countAttendanceStatuses(["present", "late", "absent", "excused", "justified"]);
    expect(rates.total).toBe(5);
    expect(rates.countedTotal).toBe(5);
    expect(rates.attendancePercent).toBe(40);
    expect(rates.absencePercent).toBe(60);
  });

  it("só justificadas: 0% de frequência e 100% de faltas", () => {
    const rates = countAttendanceStatuses(["excused", "justificado"]);
    expect(rates.attendancePercent).toBe(0);
    expect(rates.absencePercent).toBe(100);
  });

  it("neutra: justificada sai do denominador e não pune", () => {
    const rates = countAttendanceStatuses(["present", "late", "absent", "excused", "justified"], "neutral");
    expect(rates.total).toBe(5);
    expect(rates.countedTotal).toBe(3);
    expect(rates.attendancePercent).toBe(66.7);
    expect(rates.absencePercent).toBe(33.3);
    expect(rates.excusedPolicy).toBe("neutral");
  });

  it("só justificadas neutras: sem percentual, nunca 0% nem reprovação", () => {
    const rates = countAttendanceStatuses(["excused", "justificado"], "neutral");
    expect(rates.countedTotal).toBe(0);
    expect(rates.attendancePercent).toBeNull();
    expect(rates.absencePercent).toBeNull();
  });

  it("padrão claro é absence; valor inválido cai no padrão", () => {
    expect(normalizeExcusedAttendancePolicy(undefined)).toBe("absence");
    expect(normalizeExcusedAttendancePolicy("qualquer")).toBe("absence");
    expect(normalizeExcusedAttendancePolicy("neutral")).toBe("neutral");
    expect(attendanceRuleLabel()).toContain("conta como falta");
    expect(attendanceRuleLabel("neutral")).toContain("sai do cálculo");
  });

  it("relatório misto respeita a política de cada turma", () => {
    const rates = countAttendanceByPolicy([
      { status: "present", excusedPolicy: "neutral" },
      { status: "excused", excusedPolicy: "neutral" },
      { status: "excused", excusedPolicy: "absence" },
      { status: "absent", excusedPolicy: "absence" },
    ]);
    expect(rates.total).toBe(4);
    expect(rates.countedTotal).toBe(3);
    expect(rates.attendancePercent).toBe(33.3);
    expect(rates.absencePercent).toBe(66.7);
    expect(rates.policies.sort()).toEqual(["absence", "neutral"]);
  });

  it("ficha, externa e boletim neutros dão o mesmo percentual", () => {
    const entries = [
      { date: "2026-12-01", status: "present" as const },
      { date: "2026-12-08", status: "absent" as const },
      { date: "2026-12-15", status: "late" as const },
      { date: "2026-12-22", status: "excused" as const },
    ];
    expect(summarizeAttendance(entries, "neutral").percent).toBe(66.7);
    const external = summarizeStudentAttendance(
      entries.map((entry) => ({ date: entry.date, attendanceData: JSON.stringify({ "10": entry.status }) })),
      10, null, null, "neutral",
    );
    expect(external.attendanceRate).toBe(66.7);
    expect(external.absenceRate).toBe(33.3);
    expect(external.countedClasses).toBe(3);
    const outcome = calculateAcademicOutcome({
      grades: [{ score: 9 }],
      attendance: { present: 1, late: 1, absent: 1, excused: 1, total: 4, maxAbsencePercent: 25, excusedPolicy: "neutral" },
    });
    expect(outcome.attendanceRate).toBe(66.7);
    expect(outcome.absencePercent).toBe(33.3);
  });

  it("normaliza os status das três trilhas e pt-BR", () => {
    expect(normalizeAttendanceStatus("justified")).toBe("excused");
    expect(normalizeAttendanceStatus("Justificada")).toBe("excused");
    expect(normalizeAttendanceStatus("presente")).toBe("present");
    expect(normalizeAttendanceStatus("atrasado")).toBe("late");
    expect(normalizeAttendanceStatus("qualquer")).toBeNull();
  });

  it("total legado sem presenças conhecidas não inventa justificada", () => {
    const rates = attendanceRates({ total: 10, absent: 3 });
    expect(rates.present).toBe(7);
    expect(rates.absencePercent).toBe(30);
  });

  it("ficha, turma externa e boletim dão o mesmo percentual", () => {
    const entries = [
      { date: "2026-12-01", status: "present" as const },
      { date: "2026-12-08", status: "absent" as const },
      { date: "2026-12-15", status: "late" as const },
      { date: "2026-12-22", status: "excused" as const },
    ];
    expect(summarizeAttendance(entries).percent).toBe(50);
    const external = summarizeStudentAttendance(
      entries.map((entry) => ({ date: entry.date, attendanceData: JSON.stringify({ "10": entry.status }) })),
      10,
    );
    expect(external.attendanceRate).toBe(50);
    expect(external.absenceRate).toBe(50);
    const outcome = calculateAcademicOutcome({
      grades: [{ score: 9 }],
      attendance: { present: 1, late: 1, absent: 1, excused: 1, total: 4, maxAbsencePercent: 25 },
    });
    expect(outcome.attendanceRate).toBe(50);
    expect(outcome.absencePercent).toBe(50);
    expect(outcome.status).toBe("failed");
  });
});

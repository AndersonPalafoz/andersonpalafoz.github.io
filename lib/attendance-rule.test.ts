import { describe, expect, it } from "vitest";
import { attendanceRates, countAttendanceStatuses, normalizeAttendanceStatus } from "@/lib/attendance-rule";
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

import { describe, expect, it } from "vitest";
import { countAttendanceByPolicy } from "@/lib/attendance-rule";
import { flattenExternalAttendanceForReport } from "@/lib/external-attendance-report";

// Fixtures fictícias — nenhum dado real de aluno.
describe("chamada externa no relatório geral", () => {
  const classes = [{ id: 7, className: "Turma Teste", courseName: "Inglês", excusedPolicy: "neutral" }];
  const students = new Map([[7, new Map([["10", { key: "10", name: "Aluna Teste", email: null }]])]]);

  it("presente + justificada neutra = 100%, sem denominador punindo", () => {
    const records = flattenExternalAttendanceForReport(classes, students, [
      { id: 1, externalClassId: 7, date: "2026-12-01", source: "legacy", attendanceData: JSON.stringify({ "10": "present" }) },
      { id: 2, externalClassId: 7, date: "2026-12-08", source: "legacy", attendanceData: JSON.stringify({ "10": { status: "excused", justification: "Atestado" } }) },
    ]);
    expect(records).toHaveLength(2);
    expect(records[1].status).toBe("justified");
    expect(records[1].excusedPolicy).toBe("neutral");
    const rates = countAttendanceByPolicy(records);
    expect(rates.countedTotal).toBe(1);
    expect(rates.attendancePercent).toBe(100);
    expect(rates.absencePercent).toBe(0);
  });

  it("mesma chamada legada e da oferta não conta em dobro; oferta vence", () => {
    const records = flattenExternalAttendanceForReport(classes, students, [
      { id: 1, externalClassId: 7, date: "2026-12-01", source: "legacy", attendanceData: JSON.stringify({ "10": "absent" }) },
      {
        id: 2, externalClassId: 7, date: "2026-12-01", source: "offer",
        attendanceData: JSON.stringify({ "99": "present" }),
        studentKeyByStoredId: new Map([["99", "10"]]),
      },
    ]);
    expect(records).toHaveLength(1);
    expect(records[0].status).toBe("present");
  });

  it("aluno fora da turma e JSON inválido não entram", () => {
    const records = flattenExternalAttendanceForReport(classes, students, [
      { id: 1, externalClassId: 7, date: "2026-12-01", source: "legacy", attendanceData: JSON.stringify({ "42": "present" }) },
      { id: 2, externalClassId: 7, date: "2026-12-08", source: "legacy", attendanceData: "{quebrado" },
    ]);
    expect(records).toHaveLength(0);
  });
});

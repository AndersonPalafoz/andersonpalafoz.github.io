import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  filterAcademicReportRows,
  getMaxAbsenceFromMinimumAttendance,
  getMinimumAttendanceFromMaxAbsence,
  hasFailedByAttendance,
  hasFailedByGrade,
  summarizeAcademicReportRows,
} from "@/lib/external-academic-report";

describe("critérios de reprovação dos relatórios acadêmicos", () => {
  const rows = [
    { id: "nota", averageGrade: 5.9, attendancePercent: 90 },
    { id: "falta", averageGrade: 8.5, attendancePercent: 74.9 },
    { id: "ambos", averageGrade: 5, attendancePercent: 70 },
    { id: "aprovado", averageGrade: 7, attendancePercent: 80 },
    { id: "sem-dados", averageGrade: null, attendancePercent: null },
  ];

  it("classifica corretamente reprovação por nota e frequência", () => {
    expect(hasFailedByGrade(rows[0])).toBe(true);
    expect(hasFailedByGrade(rows[1])).toBe(false);
    expect(hasFailedByAttendance(rows[1])).toBe(true);
    expect(hasFailedByAttendance(rows[0])).toBe(false);
    expect(hasFailedByGrade(rows[4])).toBe(false);
    expect(hasFailedByAttendance(rows[4])).toBe(false);
  });

  it("aplica os quatro recortes disponíveis sem misturar os critérios", () => {
    expect(filterAcademicReportRows(rows, "all").map((row) => row.id)).toEqual(["nota", "falta", "ambos", "aprovado", "sem-dados"]);
    expect(filterAcademicReportRows(rows, "grade").map((row) => row.id)).toEqual(["nota", "ambos"]);
    expect(filterAcademicReportRows(rows, "attendance").map((row) => row.id)).toEqual(["falta", "ambos"]);
    expect(filterAcademicReportRows(rows, "any").map((row) => row.id)).toEqual(["nota", "falta", "ambos"]);
  });

  it("converte limite de faltas em frequência mínima e aceita percentuais decimais", () => {
    expect(getMinimumAttendanceFromMaxAbsence(25)).toBe(75);
    expect(getMinimumAttendanceFromMaxAbsence("12,5")).toBe(87.5);
    expect(getMaxAbsenceFromMinimumAttendance(80)).toBe(20);
    expect(getMaxAbsenceFromMinimumAttendance("82,5")).toBe(17.5);
    expect(hasFailedByAttendance({ averageGrade: 8, attendancePercent: 79.9 }, 80)).toBe(true);
    expect(hasFailedByAttendance({ averageGrade: 8, attendancePercent: 80 }, 80)).toBe(false);
  });

  it("calcula proporções reais de aprovados, reprovados e dados insuficientes", () => {
    expect(summarizeAcademicReportRows(rows)).toMatchObject({
      total: 5,
      approved: 1,
      failed: 3,
      insufficientData: 1,
      approvedPercent: 20,
      failedPercent: 60,
      insufficientDataPercent: 20,
      failedByGrade: 2,
      failedByAttendance: 2,
    });
    expect(summarizeAcademicReportRows(rows, 6, 80)).toMatchObject({
      total: 5,
      approved: 1,
      failed: 3,
      insufficientData: 1,
      failedByAttendance: 2,
    });
    expect(summarizeAcademicReportRows([])).toMatchObject({
      total: 0,
      approved: 0,
      failed: 0,
      insufficientData: 0,
      approvedPercent: 0,
      failedPercent: 0,
      insufficientDataPercent: 0,
    });
  });
});

// A exportação CSV/Excel/PDF vivia só no código inalcançável da antiga
// página e saiu com ele; os critérios de reprovação continuam no
// utilitário (testado acima) e os dados, na API de turmas externas.
describe("contrato dos dados acadêmicos de turmas externas", () => {
  const route = readFileSync(resolve(process.cwd(), "app/api/professor/external-classes/route.ts"), "utf8");
  const utilitySource = readFileSync(resolve(process.cwd(), "lib/external-academic-report.ts"), "utf8");
  const root = readFileSync(resolve(process.cwd(), "app/professor/turmas-externas/page.tsx"), "utf8");

  it("define critérios explícitos para reprovação por nota e frequência", () => {
    expect(utilitySource).toContain('export type AcademicReportFilter = "all" | "grade" | "attendance" | "any"');
    expect(utilitySource).toContain("export const REPORT_MIN_GRADE = 6");
    expect(utilitySource).toContain("export const REPORT_MIN_ATTENDANCE = 75");
  });

  it("consolida presença e notas a partir dos registros persistidos", () => {
    expect(route).toContain("externalClassGrades");
    expect(route).toContain("externalClassAttendance");
    expect(route).toContain("attendanceData");
  });

  it("não promete exportação inexistente na entrada canônica", () => {
    expect(root).not.toContain("exportAcademicCsv");
    expect(root).not.toContain("exportAcademicPdf");
    expect(root).toContain("ExternalClassesManager");
  });
});

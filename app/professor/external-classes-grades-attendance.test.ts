import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("External Classes Grades and Attendance Feature Contract", () => {
  it("implements saveBatchGrades and saveGrade actions in external-classes API route with validation and notifications", () => {
    const routePath = path.join(process.cwd(), "app/api/professor/external-classes/route.ts");
    expect(fs.existsSync(routePath)).toBe(true);
    const content = fs.readFileSync(routePath, "utf8");
    expect(content).toContain('action === "saveBatchGrades"');
    expect(content).toContain('action === "saveGrade"');
    expect(content).toContain("externalClassGrades");
    expect(content).toContain("notifications");
    expect(content).toContain("courseOfferStudentId: contextualOfferStudent?.id ?? null");
    expect(content).toContain("offerId: resolvedOfferId");
  });

  it("normalizes decimal score input before validation and persistence", () => {
    const routePath = path.join(process.cwd(), "app/api/professor/external-classes/route.ts");
    const content = fs.readFileSync(routePath, "utf8");
    expect(content).toContain("normalizeGradeInput");
    expect(content).toContain("const normalizedScore = normalizeGradeInput(score)");
    expect(content).toContain("const normalizedBatchMaxScore = normalizeGradeInput(maxScore || \"10.0\")");
  });

  it("provides averages and private teacher notes in the alive UI", () => {
    const detail = fs.readFileSync(path.join(process.cwd(), "components/external-class-detail.tsx"), "utf8");
    const editor = fs.readFileSync(path.join(process.cwd(), "components/external-academic-editor.tsx"), "utf8");
    expect(detail).toContain("gradesLabel");
    expect(detail).not.toContain("Notas SIMAL");
    expect(detail).toContain("toFixed(1)");
    expect(editor).toContain("Anotações do professor");
  });

  it("implements saveAttendance action in external-classes API route with date and student status map", () => {
    const routePath = path.join(process.cwd(), "app/api/professor/external-classes/route.ts");
    expect(fs.existsSync(routePath)).toBe(true);
    const content = fs.readFileSync(routePath, "utf8");
    expect(content).toContain('action === "saveAttendance"');
    expect(content).toContain("externalClassAttendance");
    expect(content).toContain("attendanceData");
    expect(content).toContain("courseOfferStudents");
    expect(content).toContain("courseOfferAttendance");
    expect(content).toContain("contextualAttendanceData");
  });

  it("renders attendance and grades management UI in the alive class detail", () => {
    const detail = fs.readFileSync(path.join(process.cwd(), "components/external-class-detail.tsx"), "utf8");
    expect(detail).toContain("saveAttendance");
    expect(detail).toContain("updateGrade");
    expect(detail).toContain("Frequência");
    expect(detail).toContain("gradesLabel");
    expect(detail).not.toContain("Notas SIMAL");
  });
});

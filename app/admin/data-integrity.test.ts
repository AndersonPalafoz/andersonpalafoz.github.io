import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const reportsRoute = readFileSync(new URL("../api/admin/academic-reports/route.ts", import.meta.url), "utf8");
const studentReportRoute = readFileSync(new URL("../api/admin/academic-reports/student/route.ts", import.meta.url), "utf8");

describe("Painel Administrativo: integridade de dados reais", () => {
  it("não inventa notas ou fórmulas arbitrárias nos relatórios acadêmicos", () => {
    expect(reportsRoute).not.toContain("7.5 +");
    expect(reportsRoute).not.toContain("student.id * 3");
    expect(reportsRoute).toContain("externalClassGrades");
  });

  it("não define proveniência baseada em paridade de ID de estudante", () => {
    expect(studentReportRoute).not.toContain("studentId % 2 === 0");
    expect(studentReportRoute).toContain("Plataforma Local");
  });

  it("relatórios não dependem mais do Google Classroom", () => {
    expect(reportsRoute.toLowerCase()).not.toContain("classroom");
    expect(reportsRoute).not.toContain("child_process");
  });

});

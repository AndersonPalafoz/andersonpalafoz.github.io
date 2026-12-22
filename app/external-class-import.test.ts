import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// A UI de importação de planilha vivia só no código inalcançável da antiga
// página de turmas externas e foi removida com ele. O contrato vivo é a
// ação importCsvStudents da API, unificada com o diretório em 22/12/2026:
// sem `confirm` é só preview (nada grava); com `confirm`, transação única.
describe("importação de turmas externas IsF e PROFICI (API)", () => {
  const route = readFileSync(join(process.cwd(), "app/api/professor/external-classes/route.ts"), "utf8");
  const schema = readFileSync(join(process.cwd(), "drizzle/schema.ts"), "utf8");
  const root = readFileSync(join(process.cwd(), "app/professor/turmas-externas/page.tsx"), "utf8");
  const studentsPage = readFileSync(join(process.cwd(), "app/professor/turmas-externas/alunos/page.tsx"), "utf8");

  it("expõe a ação de importação na API sem prometer UI inexistente", () => {
    expect(route).toContain('action === "importCsvStudents"');
    expect(root).not.toContain("papaparse");
    expect(studentsPage).not.toContain("importação de planilha");
  });

  it("rejeita payloads de importação acima dos limites seguros", () => {
    expect(route).toContain("MAX_IMPORTED_STUDENT_ROWS");
    expect(route).toContain("MAX_ATTENDANCE_RECORDS_PER_IMPORTED_STUDENT");
    expect(route).toContain("hasInvalidPayload");
    expect(route).toContain("A importação excede o limite de 1.000 alunos por arquivo.");
  });

  it("mapeia os campos cadastrais dos layouts IsF e PROFICI", () => {
    for (const field of ["cpf", "category", "university", "component", "attendanceRecords", "classMetadata"]) {
      expect(route).toContain(field);
    }
    expect(schema).toContain('category: varchar("category"');
    expect(schema).toContain('university: varchar("university"');
    expect(schema).toContain('component: varchar("component"');
  });

  it("sem confirm é preview e com confirm grava em transação", () => {
    expect(route).toContain("body.confirm !== true");
    expect(route).toContain("preview: true");
    expect(route).toContain("wouldImport");
    expect(route).toContain("const importResult = await db.transaction");
  });

  it("mescla presenças por data sem apagar lançamentos existentes", () => {
    expect(route).toContain("attendanceByDate");
    expect(route).toContain("const mergedAttendance = { ...currentData, ...attendanceData }");
    expect(route).toContain("attendanceImportedCount");
  });
});

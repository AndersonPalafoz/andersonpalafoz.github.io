import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Contrato M2 (auditoria 24/12/2026): aluno pendente sem vínculo só
 * aparece para admin ou professor responsável (teacherId) na ficha;
 * telefone não vai na exportação CSV/XLSX.
 */
describe("M2 — ficha do aluno pendente e exportação", () => {
  it("pendente não entra standalone para qualquer professor", () => {
    const source = readFileSync(
      resolve(process.cwd(), "lib/student-record-server.ts"),
      "utf8",
    );
    expect(source).not.toContain(
      'user.requestedRole === "student" && user.approvalStatus === "pending"',
    );
    const standalone = source.match(/const standalone = [^;]+;/g) ?? [];
    expect(standalone).toHaveLength(2);
    for (const line of standalone) {
      expect(line).toContain("isAdmin || user.teacherId === actorId");
    }
  });

  it("exportação de alunos não carrega telefone", () => {
    const source = readFileSync(
      resolve(process.cwd(), "app/api/professor/student-records/route.ts"),
      "utf8",
    );
    const exportBlock = source.slice(0, source.indexOf("export async function GET"));
    expect(exportBlock).not.toContain('"telefone"');
    expect(exportBlock).not.toContain("record.phone");
    // A lista JSON vinculada continua com telefone (ficha do professor da turma).
    expect(source).toContain("phone: record.phone");
  });
});

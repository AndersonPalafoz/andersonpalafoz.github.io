import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const route = readFileSync(resolve(root, "app/api/professor/external-classes/route.ts"), "utf8");
const manager = readFileSync(resolve(root, "components/external-classes-manager.tsx"), "utf8");

describe("atribuição de professores em turmas externas", () => {
  it("mantém o vínculo persistente e a autorização por turma própria ou atribuída", () => {
    expect(route).toContain("externalClassTeacherAssignments");
    expect(route).toContain("const canManageClass");
    expect(route).toContain("delegatedClassIds.has(classId)");
    expect(route).not.toContain("teacherId !== teacher?.id");
  });

  it("restringe a alteração de atribuições a administradores", () => {
    expect(route).toContain('action === "setTeacherAssignments"');
    expect(route).toContain("Somente administradores podem atribuir professores");
  });

  it("não expõe controle de atribuições na UI viva (só a API administrativa)", () => {
    // O controle visual vivia no código morto da antiga página; a
    // atribuição continua disponível pela ação administrativa da API.
    expect(manager).not.toContain("setTeacherAssignments");
    expect(route).toContain("isAdminRole(session.user.role)");
  });
});

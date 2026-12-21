import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("Turmas Externas em smartphones", () => {
  it("lista de turmas em grade responsiva com alvos de toque operáveis", () => {
    const manager = read("components/external-classes-manager.tsx");

    expect(manager).toContain("external-class-grid");
    expect(manager).toContain("lg:grid-cols-2");
    expect(manager).toContain("min-h-11");
    expect(manager).toContain("min-w-0");
  });

  it("oferece chamada com rolagem horizontal contida e aviso no mobile", () => {
    const detail = read("components/external-class-detail.tsx");

    expect(detail).toContain("overflow-x-auto");
    expect(detail).toContain("Role para o lado para ver todas as colunas");
    expect(detail).toContain("Frequência");
  });

  it("oferece busca de alunos com altura de toque e estado vazio", () => {
    const students = read("components/external-students-manager.tsx");

    expect(students).toContain('placeholder="Buscar por nome ou e-mail"');
    expect(students).toContain("h-11");
    expect(students).toContain("md:hidden");
    expect(students).toContain("Nenhum aluno encontrado");
  });
});

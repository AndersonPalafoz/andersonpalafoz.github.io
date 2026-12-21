import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8");

// Os filtros de ano/semestre viviam no código morto da antiga página.
// A busca viva é a de alunos (nome/e-mail + turma).
describe("external classes student search and class filter", () => {
  const students = read("components/external-students-manager.tsx");

  it("contains search and class filter controls in the UI", () => {
    expect(students).toContain('placeholder="Buscar por nome ou e-mail"');
    expect(students).toContain("classFilter");
    expect(students).toContain("Todas as turmas");
  });

  it("shows an explicit empty state when nothing matches", () => {
    expect(students).toContain("Nenhum aluno encontrado");
    expect(students).toContain("Notas SIMAL");
  });
});

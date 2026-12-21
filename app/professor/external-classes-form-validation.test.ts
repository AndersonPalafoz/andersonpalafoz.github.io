import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = readFileSync(join(process.cwd(), "components/external-class-create-form.tsx"), "utf8");

describe("validação do formulário de turmas externas", () => {
  it("marca instituição, período e nomes como obrigatórios", () => {
    expect(source).toContain('field("institution"');
    expect(source).toContain('field("academicTerm", "Período letivo"');
    expect(source).toContain('required: "true"');
    expect(source).toContain('placeholder: "2026.1"');
  });

  it("exibe erro de salvamento como alerta e bloqueia envio duplicado", () => {
    expect(source).toContain('role="alert"');
    expect(source).toContain("Não foi possível salvar a turma.");
    expect(source).toContain("disabled={saving");
  });

  it("expõe regras acadêmicas configuráveis com casas decimais", () => {
    expect(source).toContain("Frequência mínima para aprovação (%)");
    expect(source).toContain("getMaxAbsenceFromMinimumAttendance");
    expect(source).toContain("Média mínima");
    expect(source).toContain("step:");
  });

  it("volta para a raiz canônica após salvar", () => {
    expect(source).toContain('router.push("/professor/turmas-externas")');
    expect(source).not.toContain("/professor/turmas-externas/gerenciar");
  });
});

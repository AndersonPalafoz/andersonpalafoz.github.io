import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

// ALP2-02: editar uma turma externa não pode resetar "Unidades letivas" para 2
// nem ignorar "tem unidades". O edit-page monta initialValues filtrando as
// chaves da turma; o formulário precisa receber unitCount/hasUnits e enviar
// hasUnits como booleano (a API usa Boolean()/truthiness — a string "false"
// seria tratada como verdadeira).
describe("ALP2-02 — editar turma externa preserva unidades letivas", () => {
  it("inclui unitCount e hasUnits no initialValues do edit-page", () => {
    const editPage = read("components/external-class-edit-page.tsx");
    expect(editPage).toContain('"hasUnits"');
    expect(editPage).toContain('"unitCount"');
  });

  it("oferece o controle de 'tem unidades' no formulário", () => {
    const form = read("components/external-class-create-form.tsx");
    expect(form).toContain("A turma tem unidades letivas?");
    expect(form).toContain('value={form.hasUnits}');
  });

  it("envia hasUnits como booleano para a API", () => {
    const form = read("components/external-class-create-form.tsx");
    expect(form).toContain('hasUnits: form.hasUnits === "true"');
  });
});

// ALP2-21: o critério de frequência usa um só vocabulário — a entrada é a
// "Frequência mínima para aprovação (%)" e a gravação continua enviando
// maxAbsencePercent (convertido pelos helpers já usados nos relatórios).
describe("ALP2-21 — vocabulário único do critério de frequência", () => {
  it("mostra frequência mínima na entrada e converte para maxAbsencePercent", () => {
    const form = read("components/external-class-create-form.tsx");
    expect(form).toContain("Frequência mínima para aprovação (%)");
    expect(form).toContain("getMinimumAttendanceFromMaxAbsence(form.maxAbsencePercent)");
    expect(form).toContain("getMaxAbsenceFromMinimumAttendance(event.target.value)");
    expect(form).not.toContain("Limite de faltas (%)");
  });
});

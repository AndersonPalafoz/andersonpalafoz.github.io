import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("turmas internas e externas", () => {
  it("internas: cartão não oval, contadores e vazio de filtro distinto", () => {
    const source = read("components/internal-classes-workspace.tsx");
    expect(source).toContain("group rounded-2xl border");
    expect(source).not.toContain("group rounded-full border");
    expect(source).toContain("Resumo das turmas internas");
    expect(source).toContain("Nenhuma turma encontrada para estes filtros");
    expect(source).toContain("Limpar filtros");
  });

  it("internas: erro do resumo não vira 0% e sessão respeita fuso local", () => {
    const source = read("components/internal-class-detail.tsx");
    expect(source).toContain("summaryError");
    expect(source).toContain("As métricas ficam sem valor até carregar.");
    expect(source).toContain('value: "—"');
    expect(source).toContain("toDateTimeLocalValue(editingSession.scheduledAt)");
    expect(source).toContain("aria-controls={`internal-panel-${id}`}");
  });

  it("externas: lista busca, filtra instituição, mostra alunos e trava ação repetida", () => {
    const source = read("components/external-classes-manager.tsx");
    expect(source).toContain("Pesquisar turma, curso ou instituição");
    expect(source).toContain("Todas as instituições");
    expect(source).toContain("item.students?.length ?? 0");
    expect(source).toContain("busyAction");
    expect(source).toContain("Tentar novamente");
  });

  it("externas: notas usam instituição da turma, nota é validada e material abre", () => {
    const detail = read("components/external-class-detail.tsx");
    const editor = read("components/external-academic-editor.tsx");
    expect(detail).not.toContain("Notas SIMAL");
    expect(detail).toContain("gradesLabel");
    expect(detail).toContain("Informe uma nota entre 0 e");
    expect(detail).toContain("Abrir material");
    expect(detail).toContain("showStudentForm");
    expect(editor).toContain("Informe uma nota entre 0 e");
  });

  it("externas: detalhe pede só a turma e API mantém visibilidade professor/admin", () => {
    const detail = read("components/external-class-detail.tsx");
    const route = read("app/api/professor/external-classes/route.ts");
    expect(detail).toContain("external-classes?classId=");
    expect(route).toContain('searchParams.get("classId")');
    expect(route).toContain("and(visibilityFilter, lifecycleFilter, requestedFilter)");
    expect(route).toContain("requireTeacherOrAdmin()");
  });

  it("áreas de turma não usam fonte funcional abaixo de 16px", () => {
    for (const file of [
      "components/internal-classes-workspace.tsx",
      "components/internal-class-detail.tsx",
      "components/internal-class-attendance-panel.tsx",
      "components/internal-class-activities-panel.tsx",
      "components/external-classes-manager.tsx",
      "components/external-class-detail.tsx",
      "components/external-academic-editor.tsx",
    ]) {
      const source = read(file);
      expect(source, file).not.toMatch(/text-(xs|sm)|\[11px\]/);
    }
  });
});

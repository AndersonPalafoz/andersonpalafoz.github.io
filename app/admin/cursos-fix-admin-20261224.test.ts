import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Correções 24/12/2026 (cursos admin): contratos de tela que os testes de
// rota não alcançam — pré-seleção por ?courseId=, erro ≠ vazio com retry,
// anti-corrida e edição sem apagar syllabus/agenda.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const aulas = read("./aulas/page.tsx");
const matriculas = read("./matriculas/page.tsx");
const cursos = read("./cursos/page.tsx");

describe("admin/aulas — ?courseId= e erro de aulas", () => {
  it("lê courseId da query e pré-seleciona esse curso", () => {
    expect(aulas).toContain("useSearchParams");
    expect(aulas).toContain('searchParams.get("courseId")');
    expect(aulas).toContain("requestedCourseIdValid");
  });

  it("erro HTTP de aulas limpa a lista anterior e mostra retry (erro ≠ vazio)", () => {
    expect(aulas).toContain("if (!res.ok) throw new Error(data.error");
    expect(aulas).toContain("lessonsError");
    expect(aulas).toContain("Isso não quer dizer que o curso esteja sem aulas.");
    expect(aulas).toContain("Tentar novamente");
  });

  it("trocar de curso limpa as aulas e resposta atrasada não entra (anti-corrida)", () => {
    expect(aulas).toContain("lessonsRequestRef");
    expect(aulas).toContain("setLessons([])");
  });
});

describe("admin/matriculas — erro ≠ nenhuma matrícula", () => {
  it("falha de carga mostra erro com Tentar novamente em vez de lista vazia", () => {
    expect(matriculas).toContain("loadError && !data");
    expect(matriculas).toContain("Isso não quer dizer que não haja matrícula registrada.");
    expect(matriculas).toContain("Tentar novamente");
    expect(matriculas).toContain("loadRequestRef");
  });

  it("aluno recusado aparece como recusado, não como pendente", () => {
    expect(matriculas).toContain("Recusado — não pode ser matriculado");
  });
});

describe("admin/cursos — edição preserva o que não é editado", () => {
  it("agenda nula abre vazia e grava nulo (sem padrão inventado na edição)", () => {
    expect(cursos).toContain('classDays: course.classDays ?? ""');
    expect(cursos).toContain('classTime: course.classTime ?? ""');
    expect(cursos).toContain("classDays: formData.classDays.trim() || null");
    expect(cursos).toContain("classTime: formData.classTime.trim() || null");
  });

  it("referências/versão do syllabus são guardadas e reenviadas", () => {
    expect(cursos).toContain("preservedSyllabus");
    expect(cursos).toContain("references: preservedSyllabus.references");
    expect(cursos).toContain("version: preservedSyllabus.version");
  });

  it("curso pago sem preço é barrado no formulário antes de enviar", () => {
    expect(cursos).toContain("Curso pago precisa de preço maior que zero.");
  });
});

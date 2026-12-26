import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const legend = readFileSync(new URL("../../components/course-type-legend.tsx", import.meta.url), "utf8");
const finder = readFileSync(new URL("../../components/course-finder.tsx", import.meta.url), "utf8");
const catalog = readFileSync(new URL("../../components/course-catalog.tsx", import.meta.url), "utf8");

describe("/cursos escaneável", () => {
  it("mantém preço da turma inequívoco e condições essenciais", () => {
    expect(legend).toContain("R$ 450 por aluno/mês");
    expect(legend).toContain("4 a 8 alunos");
    expect(legend).toContain("2 aulas por semana");
    expect(legend).toContain("R$ 56,25/hora");
    expect(legend).toContain("confirmados antes da matrícula");
    expect(legend).toContain("R$ 75/hora");
    expect(legend).toContain("R$ 100/hora");
  });

  it("não volta aos blocos longos removidos", () => {
    expect(page).not.toContain("Um caminho claro da compreensão ao uso real");
    expect(page).not.toContain("Explore uma trilha organizada");
    expect(page).not.toContain("min-h-[68vh]");
    expect(finder).toContain("Três perguntas rápidas");
  });

  it("mantém busca visível e filtros recolhidos com alvo de toque", () => {
    expect(catalog).toContain("Pesquisar curso, nível ou categoria");
    expect(catalog).toContain("Filtrar cursos");
    expect(catalog).toContain("min-h-11");
  });
});

describe("/cursos capas, escuro e filtros reais", () => {
  it("usa capa própria com nível, formato e alt", () => {
    const cover = readFileSync(new URL("../../components/course-cover.tsx", import.meta.url), "utf8");
    expect(cover).toContain("Capa própria do curso");
    expect(cover).toContain("sem dependência de licença de terceiros");
    expect(catalog).toContain("<CourseCover");
  });

  it("cartões têm fundo e texto explícitos no escuro", () => {
    expect(catalog).toContain("dark:bg-[#14213D] dark:text-white");
    expect(page).toContain("dark:bg-[#14213D] dark:text-white");
  });

  it("só mostra filtro com mais de uma opção real", () => {
    expect(catalog).toContain("hasUsefulFilters");
    expect(catalog).toContain("levels.length > 1");
    expect(catalog).toContain("categories.length > 1");
    expect(catalog).toContain("courses.length > 1");
  });
});

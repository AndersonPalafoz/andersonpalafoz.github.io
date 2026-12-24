import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const studio = readFileSync(new URL("./teacher-course-studio.tsx", import.meta.url), "utf8");
const list = readFileSync(new URL("./professor-courses-list.tsx", import.meta.url), "utf8");
const writingPage = readFileSync(new URL("../app/professor/writing/page.tsx", import.meta.url), "utf8");

describe("UI de cursos do professor — sem preço/status fictícios (itens 2/3/4)", () => {
  it("estúdio não pede preço/gratuidade e avisa que a administração define", () => {
    expect(studio).not.toContain("Preço (R$)");
    expect(studio).not.toContain("Curso gratuito");
    expect(studio).not.toContain("isFree");
    expect(studio).toContain("preço e publicação são definidos pela administração");
  });

  it("estúdio normaliza a resposta em array da rota de criação", () => {
    expect(studio).toContain("Array.isArray(data) ? data[0]");
  });

  it("lista não tem selo editável, filtro nem menu de status do curso", () => {
    expect(list).not.toContain("Ativo & Pronto");
    expect(list).not.toContain("Alterar status");
    expect(list).not.toContain("statusFilter");
    expect(list).not.toContain("handleStatusChange");
  });

  it("writing mostra erro com retry em vez de fila vazia", () => {
    expect(writingPage).toContain("loadError");
    expect(writingPage).toContain("Tentar de novo");
    expect(writingPage).not.toContain("setQueue([])");
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const manager = readFileSync(join(process.cwd(), "components/external-classes-manager.tsx"), "utf8");
const errorBoundary = readFileSync(join(process.cwd(), "app/professor/turmas-externas/error.tsx"), "utf8");
const loadingBoundary = readFileSync(join(process.cwd(), "app/professor/turmas-externas/loading.tsx"), "utf8");

describe("feedback visual de turmas externas", () => {
  it("exibe erro de carregamento como alerta acessível", () => {
    expect(manager).toContain('role="alert"');
    expect(manager).toContain("Não foi possível carregar as turmas.");
    expect(manager).toContain("Não foi possível executar a ação.");
  });

  it("oferece atualização manual e estados de carregamento/vazio distintos", () => {
    expect(manager).toContain("Atualizar");
    expect(manager).toContain("Carregando turmas...");
    expect(manager).toContain("Nenhuma turma cadastrada");
    expect(manager).toContain("A lixeira está vazia");
  });

  it("possui fallback de erro de rota e carregamento com dados reais", () => {
    expect(errorBoundary).toContain("Não foi possível exibir este painel");
    expect(errorBoundary).toContain("Tentar novamente");
    expect(loadingBoundary).toContain("Carregando turmas e dados acadêmicos reais");
    expect(loadingBoundary).toContain('aria-busy="true"');
  });
});

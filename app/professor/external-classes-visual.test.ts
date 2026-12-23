import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = readFileSync(resolve(process.cwd(), "app/professor/turmas-externas/page.tsx"), "utf8");
const manager = readFileSync(resolve(process.cwd(), "components/external-classes-manager.tsx"), "utf8");
const nav = readFileSync(resolve(process.cwd(), "components/external-classes-section-nav.tsx"), "utf8");
const nextConfig = readFileSync(resolve(process.cwd(), "next.config.ts"), "utf8");

describe("contrato visual da página de turmas externas", () => {
  it("mantém hierarquia responsiva e encaminha cada fluxo para sua rota", () => {
    expect(root).toContain("ExternalClassesPageHeader");
    expect(root).toContain("ExternalClassesSectionNav");
    expect(root).toContain("ExternalClassesManager");
    expect(manager).toContain("external-class-grid");
    expect(manager).toContain("lg:grid-cols-2");
  });

  it("mantém o foco da entrada na consulta das turmas", () => {
    expect(root).toContain('title="Turmas externas"');
    expect(root).not.toContain("Visão operacional");
    expect(manager).toContain("Turmas cadastradas");
  });

  it("preserva estados de carregamento e erro na entrada", () => {
    expect(manager).toContain("Carregando turmas...");
    expect(manager).toContain('role="alert"');
    expect(manager).toContain("min-h-11");
  });

  it("nav aponta para a raiz canônica e gerenciar só redireciona", () => {
    expect(nav).toContain('href: "/professor/turmas-externas"');
    expect(nav).toContain('href: "/professor/turmas-externas/criar"');
    expect(nav).toContain('href: "/professor/turmas-externas/alunos"');
    expect(nav).not.toContain("/professor/turmas-externas/gerenciar");
    expect(nextConfig).toContain('{ source: "/professor/turmas-externas/gerenciar", destination: "/professor/turmas-externas", permanent: true }');
  });
});

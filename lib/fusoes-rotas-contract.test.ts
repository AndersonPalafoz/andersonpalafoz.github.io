import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("fusões de rotas 23/12/2026", () => {
  it("speaking é a rota canônica e ia-teste redireciona permanente", () => {
    expect(existsSync("app/dashboard/speaking/page.tsx")).toBe(true);
    expect(existsSync("app/dashboard/ia-teste/page.tsx")).toBe(false);
    expect(read("next.config.ts")).toContain('source: "/dashboard/ia-teste", destination: "/dashboard/speaking", permanent: true');
    expect(read("app/dashboard/dashboard-shell.tsx")).toContain('href: "/dashboard/speaking"');
  });
  it("perfil externo unido ao perfil único", () => {
    expect(existsSync("app/dashboard/aluno-externo/perfil/page.tsx")).toBe(false);
    expect(read("next.config.ts")).toContain('source: "/dashboard/aluno-externo/perfil", destination: "/dashboard/perfil", permanent: true');
  });
  it("fórum e depoimentos ocultos de busca, sem apagar função", () => {
    expect(read("app/forum/layout.tsx")).toContain("index: false");
    expect(read("app/depoimentos/page.tsx")).toContain("index: false");
  });
});

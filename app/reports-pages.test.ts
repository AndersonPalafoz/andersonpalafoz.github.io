import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("academic report pages", () => {
  it("uses direct Drizzle queries for the admin detailed report", () => {
    const source = read("app/api/admin/reports/route.ts");
    expect(source).toContain("db.select().from(users)");
    expect(source).toContain("db.select().from(courses)");
    expect(source).toContain("db.select().from(enrollments)");
    expect(source).toContain("db.select().from(progress)");
    expect(source).toContain("requireAdmin()");
  });

  it("redirects the orphan teacher progress page to progresso-aulas", () => {
    const source = read("next.config.ts");
    expect(source).toContain('{ source: "/professor/progresso", destination: "/professor/progresso-aulas", permanent: true }');
    expect(source).toContain('{ source: "/professor/speaking", destination: "/professor/progresso-aulas", permanent: true }');
  });

  it("keeps the speaking progress route resilient with loading and error feedback", () => {
    const source = read("app/professor/progresso-aulas/page.tsx");
    expect(source).toContain("/api/professor/progress-speaking");
    expect(source).toContain("setLoading(false)");
    expect(source).toContain("toast.error");
    expect(source).toContain("Aguardando feedback");
  });
});


describe("private report visual consistency", () => {
  it("keeps the orphan progress route as a bare redirect (no data queries)", () => {
    const source = read("next.config.ts");
    expect(source).toContain('{ source: "/professor/progresso", destination: "/professor/progresso-aulas", permanent: true }');
  });

  it("uses semantic surfaces and a loading skeleton in speaking progress", () => {
    const source = read("app/professor/progresso-aulas/page.tsx");
    expect(source).toContain("aria-busy=\"true\"");
    expect(source).toContain("surface-card h-64 animate-pulse");
    expect(source).toContain("field-control");
    expect(source).toContain("bg-muted/50");
  });

  it("keeps real report failures localized and avoids false zero metrics", () => {
    const source = read("app/admin/relatorios-academicos/page.tsx");
    expect(source).toContain("Não foi possível carregar os relatórios reais");
    expect(source).toContain("Consulta indisponível");
    expect(source).toContain("data ? data.summary.totalStudents : \"—\"");
    expect(source).toContain("pb-28");
    expect(source).toContain("Consultando os dados acadêmicos reais");
    expect(source).toContain("Verifique sua conexão e tente novamente");
  });

  it("tracks detailed report loading and exposes accessible report tabs", () => {
    const source = read("app/admin/relatorios/page.tsx");
    expect(source).toContain("detailsLoading");
    expect(source).toContain("aria-pressed");
    expect(source).toContain("data-table");
    expect(source).toContain("Carregando relatórios administrativos");
  });

  it("keeps external class failure distinct from the empty/loading states", () => {
    const manager = read("components/external-classes-manager.tsx");
    expect(manager).toContain('role="alert"');
    expect(manager).toContain("Não foi possível carregar as turmas.");
    expect(manager).toContain("Carregando turmas...");
    expect(manager).toContain("Nenhuma turma cadastrada");
  });
});

import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("rotas legadas perfil/provas e aula com slug (24/12/2026)", () => {
  it("/perfil e /admin/provas redirecionam permanente para as rotas reais", () => {
    const config = read("next.config.ts");
    expect(config).toContain('{ source: "/perfil", destination: "/dashboard/perfil", permanent: true }');
    expect(config).toContain('{ source: "/admin/provas", destination: "/admin/avaliacoes", permanent: true }');
    expect(existsSync("app/dashboard/perfil/page.tsx")).toBe(true);
    expect(existsSync("app/admin/avaliacoes/page.tsx")).toBe(true);
  });
  it("metadata da aula valida ID antes de consultar o banco (sem NaN)", () => {
    const layout = read("app/cursos/[id]/aulas/[lessonId]/layout.tsx");
    expect(layout).toContain("parseNumericRouteId(lessonId)");
    expect(layout).not.toContain("getLessonById(Number(lessonId))");
    expect(layout).toContain("Aula não encontrada");
  });
  it("página da aula com slug mostra não encontrada e volta para /cursos, sem buscar dados", () => {
    const page = read("app/cursos/[id]/aulas/[lessonId]/page.tsx");
    expect(page).toContain("parseNumericRouteId(courseId)");
    expect(page).toContain("parseNumericRouteId(lessonId)");
    expect(page).toContain("Aula não encontrada");
    expect(page).toContain('href="/cursos"');
  });

  it("guia antigo de simple past redireciona para o guia de tempos verbais", () => {
    const config = read("next.config.ts");
    expect(config).toContain('{ source: "/materiais/guia/gramatica-simple-past", destination: "/materiais/vitrine/guia-tempos-verbais-passado", permanent: true }');
    expect(existsSync("app/materiais/vitrine/[slug]/page.tsx")).toBe(true);
  });
  it("material com slug não consulta o banco com NaN", () => {
    const page = read("app/materiais/[id]/page.tsx");
    expect(page).toContain("parseNumericRouteId(id)");
    expect(page).not.toContain("getMaterialById(Number(id))");
    expect(page).not.toContain("parseInt(id)");
  });
});

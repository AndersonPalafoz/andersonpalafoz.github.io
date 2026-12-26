import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (path: string) => readFileSync(path, "utf8");
describe("lotes visuais seguintes", () => {
  it("tema no painel usa o mesmo armazenamento da navbar", () => {
    expect(read("components/theme-toggle.tsx")).toContain('localStorage.setItem("themeMode"');
    expect(read("app/dashboard/dashboard-shell.tsx")).toContain("<ThemeToggle");
    expect(read("app/globals.css")).toContain("color-scheme: dark");
  });
  it("modais fora do padrão ganham overlay, painel e a11y compartilhada", () => {
    for (const path of ["app/admin/aulas/page.tsx", "app/admin/cursos/[id]/modulos/page.tsx", "app/admin/forum/page.tsx"]) {
      const source = read(path);
      expect(source).toContain("useModalA11y");
      expect(source).toContain("modal-overlay");
      expect(source).toContain("modal-panel");
    }
  });
  it("home do aluno não duplica curso ativo no histórico", () => {
    const source = read("app/dashboard/page.tsx");
    expect(source).toContain('enrollment.status !== "active"');
    expect(source).toContain("Cursos concluídos e histórico");
  });
  it("PC estreito abre grades só com largura real", () => {
    expect(read("app/dashboard/dashboard-shell.tsx")).toContain("md:w-64 xl:w-80");
    expect(read("app/dashboard/page.tsx")).toContain("xl:grid-cols-2");
    expect(read("app/professor/page.tsx")).toContain("xl:grid-cols-2");
  });
  it("PDF tem pôster sob demanda e zero downloads não aparece", () => {
    expect(read("components/material-pdf-preview.tsx")).toContain("Ver prévia");
    expect(read("app/materiais/[id]/page.tsx")).toContain("material.downloads > 0");
    expect(read("app/dashboard/biblioteca/page.tsx")).toContain("material.downloads > 0");
    expect(read("app/professor/page.tsx")).toContain("material.downloads > 0");
  });
});

describe("auditoria visual P0 (contador, PDF, PC estreito, navbar)", () => {
  it("vitrine gratuita conta download por rota com incremento atômico", () => {
    expect(read("components/materiais-vitrine.tsx")).toContain("/api/materiais-vitrine/${m.slug}/download");
    expect(read("app/materiais/vitrine/[slug]/page.tsx")).toContain("/api/materiais-vitrine/${material.slug}/download");
    expect(read("app/api/materiais-vitrine/[slug]/download/route.ts")).toContain("sql`${materials.downloads} + 1`");
    expect(read("app/api/materials/[id]/download/route.ts")).toContain("sql`${materials.downloads} + 1`");
  });
  it("download é attachment com .pdf e prévia tem token longo", () => {
    expect(read("app/api/materials/[id]/download/file/route.ts")).toContain('"attachment"');
    expect(read("lib/material-download-token.ts")).toContain("MATERIAL_PREVIEW_TOKEN_TTL_MS = 60 * 60 * 1000");
  });
  it("PC estreito: métricas, filtros, tabela e navbar logada", () => {
    expect(read("components/student-style-dashboard-stats.tsx")).toContain("xl:grid-cols-4");
    expect(read("app/admin/cursos/page.tsx")).toContain("purposeFilter !== \"all\") && (");
    expect(read("app/admin/usuarios/page.tsx")).toContain("2xl:block");
    expect(read("components/navbar.tsx")).not.toContain("min-[1440px]:flex");
  });
});

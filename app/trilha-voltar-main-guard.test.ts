import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * Guarda de 26/12/2026: um único landmark principal por tela.
 * Área logada: o shell (dashboard-shell) é o landmark; SiteFrame
 * protegido e páginas internas usam div. Área pública: o SiteFrame
 * público é o landmark. global-error é raiz própria, fora do frame.
 */
const ALLOWED_MAIN = new Map<string, number>([
  ["app/dashboard/dashboard-shell.tsx", 1],
  ["components/site-frame.tsx", 1],
  ["app/global-error.tsx", 1],
]);

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return tsxFiles(full);
    return entry.name.endsWith(".tsx") ? [full] : [];
  });
}

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

describe("main único (sem landmark aninhado)", () => {
  it("só shell logado, SiteFrame público e global-error têm main", () => {
    const offenders: string[] = [];
    for (const root of ["app", "components"]) {
      for (const file of tsxFiles(path.join(process.cwd(), root))) {
        const relative = path.relative(process.cwd(), file).split(path.sep).join("/");
        const count = (readFileSync(file, "utf8").match(/<main(?=[\s>])/g) ?? []).length;
        const allowed = ALLOWED_MAIN.get(relative) ?? 0;
        if (count !== allowed) offenders.push(`${relative}: ${count} (esperado ${allowed})`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("SiteFrame protegido é div e o público reserva a altura exata da navbar", () => {
    const frame = read("components/site-frame.tsx");
    expect(frame).toContain('<div id="conteudo" tabIndex={-1}');
    expect(frame).toContain("pt-[calc(5rem+2px)]");
    expect(frame).not.toContain("pt-[5rem]");
  });
});

describe("Voltar sem corte abaixo da navbar fixa", () => {
  it.each([
    "app/autoria-e-ia/page.tsx",
    "app/acessibilidade/page.tsx",
    "app/termos/page.tsx",
    "app/politica-privacidade/page.tsx",
  ])("%s abre com respiro claro abaixo do cabeçalho", (file) => {
    const source = read(file);
    expect(source).toContain("px-4 pb-16 pt-10");
    expect(source).not.toContain("px-4 py-16");
    expect(source).toContain("Voltar para a página inicial");
  });
});

describe("header da trilha do curso", () => {
  it("rota da trilha ativa Meus cursos e titula Trilha do curso", () => {
    const shell = read("app/dashboard/dashboard-shell.tsx");
    expect(shell).toContain("/^\\/dashboard\\/meus-cursos\\/\\d+\\/trilha$/");
    expect(shell).toContain('if (isCourseTrailRoute) return hrefPath === "/dashboard/cursos";');
    expect(shell).toContain('"Trilha do curso"');
  });
});

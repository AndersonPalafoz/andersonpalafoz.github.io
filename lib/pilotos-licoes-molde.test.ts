import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PILOT_APPROVAL_CHECKLIST,
  PILOT_APPROVAL_FLOW,
  PILOT_GLOSSARY,
  PILOT_LESSON_SKELETONS,
  pilotTotalMinutes,
  pilotSkeletonGaps,
  validateMediaLicenseRecord,
} from "./pilotos-licoes-molde";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("pilotos L1–L3 como molde seguro", () => {
  it("dois pilotos, 9 passos, seis frentes e ESA sem regressão", () => {
    expect(PILOT_LESSON_SKELETONS).toHaveLength(2);
    const order = { engage: 0, study: 1, activate: 2 } as const;
    for (const lesson of PILOT_LESSON_SKELETONS) {
      expect(lesson.status).toBe("MOLDE_NAO_APROVADO");
      expect(lesson.steps).toHaveLength(9);
      expect(new Set(lesson.steps.map((s) => s.skill))).toEqual(
        new Set(["listening", "speaking", "reading", "writing", "grammar", "vocabulary"]),
      );
      const stages = lesson.steps.map((s) => order[s.esaStage]);
      expect(stages).toEqual([...stages].sort((a, b) => a - b));
      expect(pilotSkeletonGaps(lesson)).toContain("conteúdo da lição não aprovado nem preenchido");
    }
  });

  it("sem preço, sem gabarito e sem marca descartada no molde e na página", () => {
    const sources = [
      read("lib/pilotos-licoes-molde.ts"),
      read("app/professor/pilotos/page.tsx"),
      read("docs/pilotos-licoes-molde.md"),
    ].join("\n");
    expect(sources).not.toMatch(/R\$\s?\d/);
    expect(sources).not.toContain("answerKey");
    expect(sources).not.toContain("AndersonEdu");
    expect(sources).toContain("[Anderson preenche:");
  });

  it("página vive sob o portal do professor (layout com acesso e noindex)", () => {
    const layout = read("app/professor/layout.tsx");
    expect(layout).toContain("canAccessProfessorPortal");
    expect(layout).toContain("index: false");
    expect(read("app/sitemap.ts")).not.toContain("pilotos");
  });

  it("ficha de licença: vetos NC, ND adaptado, BY-SA e campos vazios", () => {
    const complete = {
      source: "Pexels",
      author: "Autora Exemplo",
      license: "CC0",
      url: "https://example.com/foto",
      checkedAt: "2026-12-24",
      why: "imagem nomeável da tarefa de abertura",
    };
    expect(validateMediaLicenseRecord(complete)).toEqual([]);
    expect(validateMediaLicenseRecord({ ...complete, license: "CC BY-NC 4.0" })).toContain("licença NC proibida");
    expect(validateMediaLicenseRecord({ ...complete, license: "CC BY-ND 4.0" }, { adapted: true })).toContain("ND não pode ser adaptado");
    expect(validateMediaLicenseRecord({ ...complete, license: "CC BY-ND 4.0" })).toEqual([]);
    expect(validateMediaLicenseRecord({ ...complete, license: "CC BY-SA 4.0" })).toContain("BY-SA fora até aprovação expressa de Anderson");
    expect(validateMediaLicenseRecord({ ...complete, license: "CC BY-SA 4.0" }, { bySaApprovedByAnderson: true })).toEqual([]);
    expect(validateMediaLicenseRecord({ ...complete, why: "" })).toContain("campo obrigatório vazio: why");
    expect(validateMediaLicenseRecord({ ...complete, url: "http://example.com/foto" })).toContain("URL da fonte deve ser https");
    expect(validateMediaLicenseRecord(null)).toEqual(["ficha de licença ausente"]);
  });

  it("fluxo de aprovação: aluno só depois da aprovação expressa de Anderson", () => {
    expect(PILOT_APPROVAL_FLOW.map((i) => i.step)).toEqual([1, 2, 3, 4, 5]);
    expect(PILOT_APPROVAL_FLOW[3].title).toContain("Anderson aprova");
    expect(PILOT_APPROVAL_FLOW[4].title).toContain("liberar ao aluno");
    const ids = PILOT_APPROVAL_CHECKLIST.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(PILOT_APPROVAL_CHECKLIST.some((i) => i.blocking)).toBe(true);
    expect(PILOT_GLOSSARY.map((g) => g.term)).toContain("Molde");
    for (const lesson of PILOT_LESSON_SKELETONS) {
      expect(pilotTotalMinutes(lesson)).toBe(lesson.steps.reduce((t, s) => t + s.minutes, 0));
    }
  });

  it("página: CTA, tabela acessível, checklist e glossário sem aprovar sozinha", () => {
    const page = read("app/professor/pilotos/page.tsx");
    expect(page).toContain("Ver o que falta para aprovar");
    expect(page).toContain('href="#checklist-aprovacao"');
    expect(page).toContain("<caption");
    expect(page).toContain('scope="col"');
    expect(page).toContain('scope="row"');
    expect(page).toContain('aria-label="Nesta página"');
    expect(page).toContain("min-h-11");
    expect(page).toContain("não registra");
    expect(page).not.toMatch(/onClick|fetch\(/);
  });
});

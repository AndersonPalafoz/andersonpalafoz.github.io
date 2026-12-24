import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("fases 4-6: contratos", () => {
  it("writing do aluno exige aprovação, acesso ao curso e tipo writing", () => {
    const route = read("app/api/writing/attempts/route.ts");
    expect(route).toContain("requireApprovedUser");
    expect(route).toContain('activity.type !== "writing"');
    expect(route).toContain("hasCourseProgressAccess");
    expect(route).toContain("validateWritingSubmission");
  });

  it("professor: fila por curso gerenciado, nota omitida não inventa valor", () => {
    const route = read("app/api/professor/writing/route.ts");
    expect(route).toContain("canManageCourse");
    expect(route).toContain("parseOptionalWritingScore");
    expect(route).not.toContain("score ?? 100");
    expect(route).not.toContain("score || 100");
  });

  it("LanguageTool desligado por padrão e só com consentimento explícito", () => {
    expect(read("lib/languagetool.ts")).toContain('LANGUAGETOOL_OPT_IN_ENABLED === "true"');
    expect(read("app/api/writing/languagetool/route.ts")).toContain("body?.consent !== true");
  });

  it("evidência só trava quando configurada; padrão não mexe no certificado", () => {
    const route = read("app/api/lessons/[id]/progress/route.ts");
    expect(route).toContain("if (evidenceConfig.required)");
    expect(route).toContain("missingEvidence");
  });

  it("migração é aditiva, idempotente e fica fora do journal (gate separado)", () => {
    const sql = read("docs/migrations-pendentes/0096_fases4_6_writing_esa.sql");
    expect(sql).toContain("ADD VALUE IF NOT EXISTS 'writing'");
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "writing_attempts"');
    expect(sql).not.toMatch(/DROP TABLE|DROP COLUMN|DELETE FROM/i);
    const journal = read("drizzle/migrations/meta/_journal.json");
    expect(journal).not.toContain("0096_fases4_6");
  });

  it("fase 6 não cadastra analytics/anti-spam/e-mail/agenda pagos ou com conta", () => {
    const enrichment = read("lib/free-enrichment.ts");
    for (const banned of ["umami", "turnstile", "resend", "cal.com"]) {
      expect(enrichment.toLowerCase()).not.toContain(`fetch("https://${banned}`);
    }
    expect(enrichment).toContain("CC BY-SA");
    expect(enrichment).toContain("LicenseShortName");
  });

  it("editor e telas novas respeitam fonte mínima e toque de 44px", () => {
    for (const path of [
      "components/writing-editor.tsx",
      "components/esa-lesson-map.tsx",
      "components/free-enrichment-card.tsx",
      "app/professor/writing/page.tsx",
    ]) {
      const source = read(path);
      expect(source, path).not.toMatch(/text-(xs|sm)\b/);
      expect(source, path).toMatch(/min-h-(11|24|28|44)\b/);
    }
  });
});

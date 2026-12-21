import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const externalDetail = readFileSync(new URL("../../components/external-class-detail.tsx", import.meta.url), "utf8");
const progressPage = readFileSync(new URL("./progresso-aulas/page.tsx", import.meta.url), "utf8");
const progressRoute = readFileSync(new URL("../api/professor/progress-speaking/route.ts", import.meta.url), "utf8");
const legacyRoute = readFileSync(new URL("../api/professor/external-classes/route.ts", import.meta.url), "utf8");

describe("offer context integration contracts", () => {
  it("keeps the legacy class URL and returns to the canonical root", () => {
    expect(externalDetail).toContain('href="/professor/turmas-externas"');
    expect(externalDetail).not.toContain("/professor/turmas-externas/gerenciar");
    expect(externalDetail).toContain("saveAttendance");
    expect(legacyRoute).toContain("offerId: resolvedOfferId");
  });

  it("loads and refreshes progress using the selected offer context", () => {
    expect(progressPage).toContain("useSearchParams");
    expect(progressPage).toContain("/api/professor/progress-speaking${contextQuery}");
    expect(progressPage).toContain('payload.append("offerId", offerId)');
    expect(progressPage).toContain('payload.append("classId", classId)');
  });

  it("enforces offer access and enrollment before returning contextual progress", () => {
    expect(progressRoute).toContain("resolveAcademicContext");
    expect(progressRoute).toContain("canAccessAcademicContext");
    expect(progressRoute).toContain("courseOfferStudents");
    expect(progressRoute).toContain("O aluno não está matriculado nesta oferta.");
  });

  it("validates that offerId and classId refer to the same legacy source", () => {
    expect(legacyRoute).toContain("requestedOfferId");
    expect(legacyRoute).toContain("A oferta e a turma informadas não correspondem.");
    expect(legacyRoute).toContain("sourceExternalClassId");
  });
});

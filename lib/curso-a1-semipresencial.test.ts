import { describe, expect, it } from "vitest";
import {
  A1_APPROVED_RULES,
  A1_COURSE,
  A1_DECISIONS,
  A1_SESSIONS,
  A1_UNITS,
  a1CourseGaps,
  a1DisplayModality,
  a1StudentProjection,
} from "./curso-a1-semipresencial";

describe("curso A1 semipresencial 1 ano, 2h/semana (molde)", () => {
  it("é semipresencial, sem preço inventado", () => {
    expect(a1DisplayModality()).toBe("semipresencial");
    expect(A1_COURSE.priceBrl).toBeNull();
    expect(A1_COURSE.status).toBe("MOLDE_NAO_APROVADO");
  });

  it("núcleo aprovado D0-A: 12 unidades, 48 semanas, 96 sessões, 96h", () => {
    expect(A1_UNITS).toHaveLength(12);
    expect(A1_SESSIONS).toHaveLength(96);
    expect(A1_COURSE.totalHours).toBe(96);
    expect(A1_COURSE.certificateHours).toBe(96);
    expect(A1_COURSE.teachingWeeks).toBe(48);
    expect(A1_COURSE.reviewWeeks).toBe(4);
    const minutes = A1_SESSIONS.reduce((sum, s) => sum + s.minutes, 0);
    expect(minutes).toBe(48 * 2 * 60);
    for (let week = 1; week <= 48; week += 1) {
      const sessions = A1_SESSIONS.filter(
        (s) => (s.unit - 1) * 4 + s.week === week,
      );
      expect(sessions.map((s) => s.mode).sort()).toEqual(["online", "presencial"]);
      expect(sessions.reduce((sum, s) => sum + s.minutes, 0)).toBe(120);
    }
  });

  it("toda sessão tem ESA sem regressão e fecha nos minutos", () => {
    const order = { engage: 0, study: 1, activate: 2 } as const;
    for (const session of A1_SESSIONS) {
      const stages = session.steps.map((step) => order[step.esaStage]);
      expect(stages).toEqual([...stages].sort((a, b) => a - b));
      expect(session.steps.reduce((sum, step) => sum + step.minutes, 0)).toBe(session.minutes);
    }
  });

  it("quatro habilidades em toda unidade", () => {
    for (let unit = 1; unit <= 12; unit += 1) {
      const skills = new Set(
        A1_SESSIONS.filter((s) => s.unit === unit).flatMap((s) =>
          s.steps.map((step) => step.skill),
        ),
      );
      for (const skill of ["listening", "speaking", "reading", "writing"] as const) {
        expect(skills.has(skill)).toBe(true);
      }
    }
  });

  it("projeção do aluno nunca carrega professor/gabarito/roteiro", () => {
    const student = JSON.stringify(a1StudentProjection());
    expect(student).not.toContain("professor");
    expect(student).not.toContain("gabarito");
    expect(student).not.toContain("teacherScript");
    expect(student).not.toContain("planB");
  });

  it("decisões D0–D6 aprovadas nas recomendadas, sem abrir turma/vitrine/preço", () => {
    expect(A1_DECISIONS.map((d) => d.id)).toEqual(["D0", "D1", "D2", "D3", "D4", "D5", "D6"]);
    for (const decision of A1_DECISIONS) {
      expect(decision.status).toBe("APROVADA_RECOMENDADA");
      expect(decision.approvedAt).toBe("2026-12-24");
      expect(decision.recommended.length).toBeGreaterThan(20);
      expect(decision.alternatives.length).toBeGreaterThan(10);
      expect(decision.impact.length).toBeGreaterThan(10);
    }
    expect(A1_COURSE.priceBrl).toBeNull();
    expect(A1_COURSE.status).toBe("MOLDE_NAO_APROVADO");
    const student = JSON.stringify(a1StudentProjection());
    expect(student).not.toContain("APROVADA_RECOMENDADA");
    expect(student).not.toContain("Aprovada (recomendada)");
    // Gates aprovados não autorizam abertura nem preço novo.
    expect(A1_APPROVED_RULES.firstClassDelivery.mode).toBe("ead_assistido");
    expect(A1_APPROVED_RULES.firstClassDelivery.eadPlenoLaunchesNow).toBe(false);
    expect(A1_APPROVED_RULES.firstClassDelivery.inPersonOrBlendedClassLaunchesNow).toBe(false);
    expect(A1_APPROVED_RULES.pricingFrame.newPriceCreated).toBe(false);
    expect(A1_APPROVED_RULES.audioVoice.modelTextsAndTargetWords).toBe("voz_de_anderson");
    expect(A1_APPROVED_RULES.certificateEvidence.minUnitsWithCorrectedSpeakingAndWriting).toBe(9);
    expect(A1_APPROVED_RULES.certificateEvidence.minLiveParticipation).toBe(0.75);
    expect(A1_APPROVED_RULES.rubrics.writingCriteria).toHaveLength(4);
    expect(A1_APPROVED_RULES.rubrics.speakingCriteria).toContain("pronuncia_inteligivel");
    expect(A1_APPROVED_RULES.contentApproval.anyUnitApprovedYet).toBe(false);
    expect(A1_APPROVED_RULES.contentApproval.openingClassOrStorefrontAuthorized).toBe(false);
  });

  it("lacunas honestas: U1 piloto, voz, assinatura e nada aberto", () => {
    const gaps = a1CourseGaps().join(" ");
    expect(gaps).toContain("D0–D6 aprovadas");
    expect(gaps).toContain("U1 piloto");
    expect(gaps).toContain("brief");
    expect(gaps).toContain("assinatura do certificado");
    expect(gaps).toContain("não importado");
  });
});

import { describe, expect, it } from "vitest";
import { PILOT_MEDALS } from "./medal-pilot-catalog";
import {
  eligibleMedalCodes,
  EMPTY_MEDAL_COUNTS,
  isMedalEligible,
  MEDAL_THRESHOLDS,
  skillsCovered,
} from "./medal-triggers";

describe("gatilhos automáticos das medalhas", () => {
  it("toda medalha automática do catálogo tem limiar; manual não tem", () => {
    for (const medal of PILOT_MEDALS) {
      if (medal.trigger === "automatic") {
        expect(MEDAL_THRESHOLDS).toHaveProperty(medal.code);
      } else {
        expect(MEDAL_THRESHOLDS).not.toHaveProperty(medal.code);
      }
    }
  });

  it("sem prática registrada, nenhuma medalha é elegível", () => {
    expect(eligibleMedalCodes(EMPTY_MEDAL_COUNTS)).toEqual([]);
  });

  it("limiares das habilidades disparam nos valores certos", () => {
    const counts = {
      ...EMPTY_MEDAL_COUNTS,
      distinctSpeakingActivities: 10,
      distinctListeningActivities: 3,
      distinctReadingActivities: 3,
      distinctWritingActivities: 3,
      writingRewrites: 1,
      distinctVocabularyActivities: 5,
      distinctGrammarActivities: 4,
      distinctQuizActivities: 5,
    };
    const eligible = eligibleMedalCodes(counts);
    expect(eligible).toContain("voz-em-pratica");
    expect(eligible).toContain("voz-confiante");
    expect(eligible).toContain("voz-fluente");
    expect(eligible).toContain("escuta-em-pratica");
    expect(eligible).not.toContain("escuta-atenta");
    expect(eligible).toContain("leitor-em-pratica");
    expect(eligible).toContain("primeira-escrita");
    expect(eligible).toContain("escrita-em-destaque");
    expect(eligible).toContain("revisao-que-fortalece");
    expect(eligible).toContain("explorador-do-vocabulario");
    expect(eligible).not.toContain("mestre-da-gramatica"); // 4 de 5
    expect(eligible).toContain("mente-afiada");
    expect(eligible).toContain("quatro-habilidades");
    expect(skillsCovered(counts)).toBe(4);
  });

  it("jornada e domínio: percentual, curso mínimo e certificado", () => {
    const halfway = { ...EMPTY_MEDAL_COUNTS, completedLessons: 6, bestCoursePercent: 50, bestCourseTotalLessons: 12 };
    expect(isMedalEligible("primeiro-passo", halfway)).toBe(true);
    expect(isMedalEligible("trilha-iniciada", halfway)).toBe(true);
    expect(isMedalEligible("metade-do-caminho", halfway)).toBe(true);
    expect(isMedalEligible("curso-concluido", halfway)).toBe(false);

    const tinyCourse = { ...EMPTY_MEDAL_COUNTS, completedLessons: 1, bestCoursePercent: 100, bestCourseTotalLessons: 1 };
    expect(isMedalEligible("curso-concluido", tinyCourse)).toBe(false);

    const finished = { ...tinyCourse, completedLessons: 12, bestCourseTotalLessons: 12, certificates: 1 };
    expect(isMedalEligible("curso-concluido", finished)).toBe(true);
    expect(isMedalEligible("conquista-certificada", finished)).toBe(true);
  });

  it("constância de 7 e 30 dias", () => {
    expect(isMedalEligible("constancia-na-trilha", { ...EMPTY_MEDAL_COUNTS, streakDays: 7 })).toBe(true);
    expect(isMedalEligible("constancia-de-um-mes", { ...EMPTY_MEDAL_COUNTS, streakDays: 29 })).toBe(false);
    expect(isMedalEligible("constancia-de-um-mes", { ...EMPTY_MEDAL_COUNTS, streakDays: 30 })).toBe(true);
  });
});

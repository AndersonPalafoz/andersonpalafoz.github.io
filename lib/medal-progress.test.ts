import { describe, expect, it } from "vitest";
import { medalProgressFor } from "./medal-progress";
import { medalCelebrationMessage } from "./medal-celebration";
import { medalCategoryLabel } from "./medal-pilot-catalog";

const counts = {
  completedLessons: 0,
  bestCoursePercent: 18.7,
  distinctSpeakingActivities: 2,
  distinctListeningActivities: 1,
  streakDays: 5,
};

describe("progresso parcial das medalhas", () => {
  it("usa as mesmas contagens dos gatilhos", () => {
    expect(medalProgressFor("voz-confiante", counts)?.label).toBe("2 de 3 speakings em atividades diferentes");
    expect(medalProgressFor("escuta-em-pratica", counts)?.label).toBe("1 de 3 escutas concluídas");
    expect(medalProgressFor("trilha-iniciada", counts)?.label).toBe("18% de 25% de um curso");
    expect(medalProgressFor("constancia-na-trilha", counts)?.label).toBe("5 de 7 dias de sequência");
    expect(medalProgressFor("primeiro-passo", counts)?.current).toBe(0);
  });

  it("não inventa progresso para medalha manual", () => {
    expect(medalProgressFor("participacao-destacada", counts)).toBeNull();
    expect(medalProgressFor("colaborador-da-turma", counts)).toBeNull();
  });

  it("progresso das medalhas novas usa as contagens reais", () => {
    const rich = {
      ...counts,
      distinctReadingActivities: 2,
      distinctWritingActivities: 1,
      writingRewrites: 0,
      distinctVocabularyActivities: 4,
      distinctGrammarActivities: 5,
      distinctQuizActivities: 3,
      certificates: 0,
    };
    expect(medalProgressFor("leitor-em-pratica", rich)?.label).toBe("2 de 3 leituras concluídas");
    expect(medalProgressFor("escrita-em-destaque", rich)?.label).toBe("1 de 3 textos em atividades diferentes");
    expect(medalProgressFor("explorador-do-vocabulario", rich)?.current).toBe(4);
    expect(medalProgressFor("mestre-da-gramatica", rich)?.current).toBe(5);
    expect(medalProgressFor("mente-afiada", rich)?.label).toBe("3 de 5 quizzes com nota 80+");
    expect(medalProgressFor("quatro-habilidades", rich)?.label).toBe("4 de 4 habilidades praticadas");
    expect(medalProgressFor("constancia-de-um-mes", rich)?.label).toBe("5 de 30 dias de sequência");
  });

  it("limita o progresso ao alvo", () => {
    const over = { ...counts, distinctSpeakingActivities: 9, streakDays: 30 };
    expect(medalProgressFor("voz-confiante", over)?.current).toBe(3);
    expect(medalProgressFor("constancia-na-trilha", over)?.current).toBe(7);
  });
});

describe("celebração imediata e categorias", () => {
  it("monta mensagem de medalha e pontos", () => {
    expect(medalCelebrationMessage({ awardedMedals: ["voz-confiante"], pointsAwarded: 10 }))
      .toBe("Nova medalha: Voz Confiante! +10 pontos de constância.");
    expect(medalCelebrationMessage({ awardedMedals: [], pointsAwarded: 0 })).toBeNull();
    expect(medalCelebrationMessage({})).toBeNull();
  });

  it("traduz categorias para pt-BR", () => {
    expect(medalCategoryLabel("achievement")).toBe("Conquistas");
    expect(medalCategoryLabel("academic")).toBe("Habilidades");
    expect(medalCategoryLabel("streak")).toBe("Constância");
    expect(medalCategoryLabel("manual")).toBe("Reconhecimento");
    expect(medalCategoryLabel("mastery")).toBe("Domínio");
  });
});

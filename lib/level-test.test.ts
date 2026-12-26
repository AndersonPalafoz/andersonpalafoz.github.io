import { describe, expect, it } from "vitest";
import {
  CEFR_LEVELS,
  LEVEL_SKILLS,
  LEVEL_TEST_QUESTIONS,
  LEVEL_TEST_START_ABILITY,
  LEVEL_TEST_TOTAL,
  nextAbility,
  pickNextQuestion,
  resultFromAnswers,
  type LevelAnswer,
} from "./level-test";

function simulate(decide: (levelIndex: number) => boolean) {
  let ability = LEVEL_TEST_START_ABILITY;
  const answers: LevelAnswer[] = [];
  for (let i = 0; i < LEVEL_TEST_TOTAL; i += 1) {
    const question = pickNextQuestion(answers, ability);
    if (!question) break;
    const correct = decide(CEFR_LEVELS.indexOf(question.level));
    answers.push({
      questionId: question.id,
      chosen: correct ? question.answer : (question.answer + 1) % question.options.length,
      correct,
    });
    ability = nextAbility(ability, question, correct);
  }
  return { answers, ability, result: resultFromAnswers(answers, ability) };
}

describe("teste de nível adaptativo", () => {
  it("banco equilibrado: 8 por nível, 10 por habilidade, respostas distribuídas", () => {
    expect(LEVEL_TEST_QUESTIONS).toHaveLength(40);
    for (const level of CEFR_LEVELS) {
      expect(LEVEL_TEST_QUESTIONS.filter((q) => q.level === level)).toHaveLength(8);
    }
    for (const skill of LEVEL_SKILLS) {
      expect(LEVEL_TEST_QUESTIONS.filter((q) => q.skill === skill)).toHaveLength(10);
    }
    const positions = [0, 1, 2, 3].map(
      (i) => LEVEL_TEST_QUESTIONS.filter((q) => q.answer === i).length,
    );
    for (const count of positions) expect(count).toBeGreaterThanOrEqual(6);
    for (const q of LEVEL_TEST_QUESTIONS) {
      expect(new Set(q.options).size).toBe(q.options.length);
      if (q.skill === "listening") expect(q.audioText?.length).toBeGreaterThan(10);
      if (q.skill === "reading") expect(q.passage?.length).toBeGreaterThan(20);
    }
  });

  it("quem acerta tudo chega ao C1; quem erra tudo fica no A1", () => {
    expect(simulate(() => true).result.level).toBe("C1");
    expect(simulate(() => false).result.level).toBe("A1");
  });

  it("quem domina até B1 e erra acima fica perto do B1", () => {
    const { result } = simulate((levelIndex) => levelIndex <= 2);
    expect(["B1", "B2"]).toContain(result.level);
    expect(result.skills).toHaveLength(4);
    expect(result.total).toBe(LEVEL_TEST_TOTAL);
  });

  it("sem escuta, o rodízio usa só as outras habilidades", () => {
    const answers: LevelAnswer[] = [];
    let ability = LEVEL_TEST_START_ABILITY;
    for (let i = 0; i < LEVEL_TEST_TOTAL; i += 1) {
      const question = pickNextQuestion(answers, ability, ["listening"]);
      expect(question?.skill).not.toBe("listening");
      if (!question) break;
      answers.push({ questionId: question.id, chosen: question.answer, correct: true });
      ability = nextAbility(ability, question, true);
    }
    expect(answers).toHaveLength(LEVEL_TEST_TOTAL);
  });
});

import { describe, expect, it } from "vitest";
import {
  answerKeyAlignmentProblems,
  HUMAN_LESSON_PLANS,
} from "./gramatica-a2-licoes-humanas";
import { isPendingHumanReplacement } from "./midia-humana";

describe("Gramática A2 — lições refeitas para material humano", () => {
  it("12 aulas, cada uma com roteiro de vídeo humano e listening em etapas", () => {
    expect(HUMAN_LESSON_PLANS).toHaveLength(12);
    for (const plan of HUMAN_LESSON_PLANS) {
      expect(plan.videoScript.map((beat) => beat.beat)).toEqual([
        "abertura",
        "diagrama",
        "dialogo",
        "fechamento",
      ]);
      expect(plan.listeningStages.map((stage) => stage.stage)).toEqual([
        "pre-listening",
        "gist",
        "detalhe",
        "transcricao",
      ]);
      expect(plan.dialogue).toHaveLength(6);
      expect(plan.shadowingLines).toHaveLength(6);
    }
  });

  it("transcrição é exatamente o diálogo a gravar, com Ana e Carlos", () => {
    for (const plan of HUMAN_LESSON_PLANS) {
      expect(plan.transcript).toContain("Ana:");
      expect(plan.transcript).toContain("Carlos:");
      for (const { speaker, line } of plan.dialogue) {
        expect(plan.transcript).toContain(`${speaker}: ${line}`);
      }
    }
  });

  it("gabarito alinhado à transcrição nas 12 aulas", () => {
    for (const plan of HUMAN_LESSON_PLANS) {
      expect(plan.answerKey).toHaveLength(3);
      expect(answerKeyAlignmentProblems(plan)).toEqual([]);
    }
  });

  it("arquivos humanos substituem os sintéticos nos mesmos caminhos bloqueados", () => {
    for (const plan of HUMAN_LESSON_PLANS) {
      expect(isPendingHumanReplacement(plan.audioObjectPath)).toBe(true);
      expect(isPendingHumanReplacement(plan.videoObjectPath)).toBe(true);
    }
  });
});

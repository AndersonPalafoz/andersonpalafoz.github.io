import { describe, expect, it } from "vitest";
import {
  gradeListeningAnswers,
  parseListeningTask,
  sanitizeListeningTaskForStudent,
  stripListeningSecretsFromMetadata,
} from "@/lib/listening-task";

const metadata = {
  lessonId: 9,
  listening: {
    transcript: "Hello, my name is Ana.",
    ttsText: "Hello, my name is Ana.",
    questions: [
      {
        id: "q1",
        prompt: "What is her name?",
        options: ["Ana", "Maria"],
        correctIndex: 0,
        explanation: "Ela diz: my name is Ana.",
      },
      { id: "bad", prompt: "Sem gabarito válido", options: ["A"], correctIndex: 0 },
    ],
  },
};

describe("tarefa de listening no metadata", () => {
  it("interpreta perguntas válidas e descarta malformadas", () => {
    const task = parseListeningTask(metadata);
    expect(task.questions).toHaveLength(1);
    expect(task.transcript).toContain("Ana");
    expect(parseListeningTask(null).questions).toEqual([]);
    expect(parseListeningTask({}).questions).toEqual([]);
  });

  it("não vaza gabarito, explicação nem transcrição para o aluno", () => {
    const student = sanitizeListeningTaskForStudent(metadata, { exposeTtsText: false });
    expect(student?.questions).toEqual([
      { id: "q1", prompt: "What is her name?", options: ["Ana", "Maria"] },
    ]);
    expect(student?.ttsText).toBeNull();
    expect(JSON.stringify(student)).not.toContain("correctIndex");
    expect(JSON.stringify(student)).not.toContain("my name is Ana");

    const stripped = stripListeningSecretsFromMetadata(metadata, { exposeTtsText: false });
    expect(stripped?.lessonId).toBe(9);
    expect(JSON.stringify(stripped)).not.toContain("correctIndex");
  });

  it("só expõe o texto da voz do computador quando não há áudio gravado", () => {
    const student = sanitizeListeningTaskForStudent(metadata, { exposeTtsText: true });
    expect(student?.ttsText).toContain("Ana");
  });

  it("corrige no servidor e só então revela explicação e transcrição", () => {
    const task = parseListeningTask(metadata);
    const wrong = gradeListeningAnswers(task, { q1: 1 });
    expect(wrong.correctCount).toBe(0);
    expect(wrong.results[0].explanation).toContain("Ana");
    expect(wrong.transcript).toContain("Ana");
    expect(gradeListeningAnswers(task, { q1: 0 }).correctCount).toBe(1);
  });
});

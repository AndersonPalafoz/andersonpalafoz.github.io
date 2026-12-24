/**
 * Tarefa de Listening guardada no `metadata` (jsonb) da atividade — sem
 * migração nova. Formato esperado em `activities.metadata.listening`:
 *
 * {
 *   transcript?: string,   // só revelada depois de responder
 *   ttsText?: string,      // texto para voz do computador quando não há áudio
 *   questions?: Array<{
 *     id: string, prompt: string, options: string[],
 *     correctIndex: number, explanation?: string
 *   }>
 * }
 *
 * O gabarito (correctIndex/explanation/transcript) nunca vai para a tela
 * nem para a API do aluno antes da resposta: `sanitizeListeningTaskForStudent`
 * remove esses campos e a correção acontece no servidor
 * (`gradeListeningAnswers`), que só então devolve explicação e transcrição.
 */

export interface ListeningQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface ListeningTask {
  transcript: string | null;
  ttsText: string | null;
  questions: ListeningQuestion[];
}

export interface StudentListeningQuestion {
  id: string;
  prompt: string;
  options: string[];
}

export interface StudentListeningTask {
  questions: StudentListeningQuestion[];
  /** Só presente quando não há áudio gravado e a voz do computador é o fallback. */
  ttsText: string | null;
  hasTranscript: boolean;
}

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().slice(0, maxLength);
  return text ? text : null;
}

export function parseListeningTask(metadata: unknown): ListeningTask {
  const empty: ListeningTask = { transcript: null, ttsText: null, questions: [] };
  if (!metadata || typeof metadata !== "object") return empty;
  const raw = (metadata as { listening?: unknown }).listening;
  if (!raw || typeof raw !== "object") return empty;
  const task = raw as Record<string, unknown>;

  const questions: ListeningQuestion[] = [];
  if (Array.isArray(task.questions)) {
    for (const item of task.questions.slice(0, 20)) {
      if (!item || typeof item !== "object") continue;
      const question = item as Record<string, unknown>;
      const id = cleanText(question.id, 80);
      const prompt = cleanText(question.prompt, 1000);
      const options = Array.isArray(question.options)
        ? question.options
            .map((option) => cleanText(option, 500))
            .filter((option): option is string => Boolean(option))
            .slice(0, 6)
        : [];
      const correctIndex = Number(question.correctIndex);
      if (!id || !prompt || options.length < 2) continue;
      if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) continue;
      if (questions.some((existing) => existing.id === id)) continue;
      questions.push({
        id,
        prompt,
        options,
        correctIndex,
        explanation: cleanText(question.explanation, 1000) ?? undefined,
      });
    }
  }

  return {
    transcript: cleanText(task.transcript, 20000),
    ttsText: cleanText(task.ttsText, 5000),
    questions,
  };
}

/**
 * Versão segura para o aluno: sem gabarito, sem explicação e sem
 * transcrição. `ttsText` só é exposto quando não existe áudio gravado
 * (`exposeTtsText`), porque ele é, na prática, a transcrição falada.
 */
export function sanitizeListeningTaskForStudent(
  metadata: unknown,
  options: { exposeTtsText: boolean },
): StudentListeningTask | null {
  const task = parseListeningTask(metadata);
  if (task.questions.length === 0 && !task.ttsText && !task.transcript) return null;
  return {
    questions: task.questions.map(({ id, prompt, options }) => ({ id, prompt, options })),
    ttsText: options.exposeTtsText ? task.ttsText : null,
    hasTranscript: Boolean(task.transcript),
  };
}

/** Remove os segredos da tarefa do metadata antes de qualquer resposta ao aluno. */
export function stripListeningSecretsFromMetadata<T extends Record<string, unknown>>(
  metadata: T | null | undefined,
  options: { exposeTtsText: boolean },
): T | null | undefined {
  if (!metadata || typeof metadata !== "object" || !("listening" in metadata)) return metadata;
  const task = sanitizeListeningTaskForStudent(metadata, options);
  return { ...metadata, listening: task };
}

export interface ListeningGradeResult {
  questionId: string;
  correct: boolean;
  correctIndex: number;
  explanation: string | null;
}

export function gradeListeningAnswers(
  task: ListeningTask,
  answers: Record<string, unknown>,
): { results: ListeningGradeResult[]; correctCount: number; total: number; transcript: string | null } {
  const results = task.questions.map((question) => ({
    questionId: question.id,
    correct: Number(answers[question.id]) === question.correctIndex,
    correctIndex: question.correctIndex,
    explanation: question.explanation ?? null,
  }));
  return {
    results,
    correctCount: results.filter((result) => result.correct).length,
    total: results.length,
    transcript: task.transcript,
  };
}

/**
 * Conclusão de aula: o progresso persistido é a fonte da verdade.
 *
 * XP, streak, certificado, medalhas e a coluna de progresso da matrícula
 * são efeitos colaterais. Antes, qualquer falha transitória num deles
 * (Neon frio, storage do PDF, uma das ~12 consultas das medalhas) virava
 * HTTP 500 "Não foi possível atualizar o progresso" mesmo com a aula já
 * gravada como concluída — o aluno via erro, clicava de novo e "agora
 * conseguia". Efeito colateral que falha é registrado e reportado como
 * pendente, nunca derruba a conclusão já persistida.
 */

export type IsolatedResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: unknown };

export async function runIsolated<T>(
  label: string,
  step: () => Promise<T>,
): Promise<IsolatedResult<T>> {
  try {
    return { ok: true, value: await step() };
  } catch (error) {
    console.error(`[lesson-completion] efeito colateral falhou: ${label}`, error);
    return { ok: false, error };
  }
}

/** Percentual da trilha do curso (ex.: 1 de 12 aulas = 8%). */
export function courseTrackPercent(completedLessons: number, totalLessons: number): number {
  if (!Number.isFinite(totalLessons) || totalLessons <= 0) return 0;
  const completed = Math.min(totalLessons, Math.max(0, completedLessons || 0));
  return Math.round((completed / totalLessons) * 100);
}

/**
 * Decisão de sincronização da matrícula a partir da trilha real.
 * Promove para "completed" só em 100%; nunca rebaixa uma conclusão já
 * registrada (pode ter vindo de fonte manual/externa), mas o percentual
 * gravado sempre acompanha as aulas — relatórios, compras e avaliação do
 * curso leem essa coluna.
 */
export function enrollmentSyncDecision(input: {
  percent: number;
  currentStatus?: string | null;
  currentCompletedAt?: Date | null;
  now?: Date;
}): { progress: number; status?: "completed"; completedAt?: Date } {
  const progress = Math.min(100, Math.max(0, Math.round(input.percent || 0)));
  if (progress >= 100 && input.currentStatus !== "completed") {
    return { progress, status: "completed", completedAt: input.currentCompletedAt ?? input.now ?? new Date() };
  }
  if (progress >= 100 && !input.currentCompletedAt) {
    return { progress, completedAt: input.now ?? new Date() };
  }
  return { progress };
}

/** Retry do cliente só vale para falha transitória (rede/5xx); 4xx é decisão do servidor. */
export function shouldRetryCompletion(status: number | null): boolean {
  return status === null || status >= 500;
}

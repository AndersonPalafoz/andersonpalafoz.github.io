/**
 * Percentual EXATO de conclusão: 100 somente com todas as aulas concluídas.
 * 199/200 é 99, nunca 100 por arredondamento (antes `Math.round` liberava
 * certificado/progresso completo faltando uma aula).
 */
export function exactCourseProgressPercent(
  completedLessons?: number | null,
  totalLessons?: number | null,
): number {
  const total = Math.max(0, Math.floor(totalLessons ?? 0));
  if (total <= 0) return 0;
  const completed = Math.min(total, Math.max(0, Math.floor(completedLessons ?? 0)));
  if (completed >= total) return 100;
  return Math.min(99, Math.floor((completed / total) * 100));
}

/**
 * Fonte única do percentual de progresso de uma matrícula.
 *
 * O topo do dashboard calculava a partir das aulas concluídas
 * (`resume.percentage`, ex.: 9%) enquanto histórico, perfil e exportação
 * liam a coluna gravada `enrollments.progress` (0% quando nunca foi
 * atualizada) — o aluno via 9% e 0% na mesma tela. Quem tem aulas
 * concluídas manda: o percentual derivado das aulas vence a coluna
 * gravada; sem aulas no curso, vale a coluna.
 */
export function enrollmentProgressPercent(input: {
  storedProgress?: number | null;
  completedLessons?: number | null;
  totalLessons?: number | null;
  status?: string | null;
}): number {
  const total = input.totalLessons ?? 0;
  if (total > 0) {
    return exactCourseProgressPercent(input.completedLessons, total);
  }
  if (input.status === "completed") return 100;
  const stored = input.storedProgress ?? 0;
  if (!Number.isFinite(stored)) return 0;
  return Math.min(100, Math.max(0, Math.round(stored)));
}

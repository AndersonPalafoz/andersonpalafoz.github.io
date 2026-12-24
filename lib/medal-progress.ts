/**
 * Progresso parcial das medalhas automáticas, a partir das MESMAS contagens
 * que disparam os gatilhos (uma fonte de verdade). Medalha manual ou sem
 * fonte de dado confiável não ganha barra inventada: progress = null.
 */
export type MedalProgress = {
  current: number;
  target: number;
  unit: string;
  label: string;
};

export type MedalProgressCounts = {
  completedLessons: number;
  bestCoursePercent: number;
  distinctSpeakingActivities: number;
  distinctListeningActivities: number;
  streakDays: number;
};

function capped(current: number, target: number, unit: string, label: string): MedalProgress {
  return { current: Math.max(0, Math.min(current, target)), target, unit, label };
}

export function medalProgressFor(code: string, counts: MedalProgressCounts): MedalProgress | null {
  switch (code) {
    case "primeiro-passo":
      return capped(counts.completedLessons, 1, "aula", `${Math.min(counts.completedLessons, 1)} de 1 aula concluída`);
    case "trilha-iniciada": {
      const percent = Math.max(0, Math.min(Math.floor(counts.bestCoursePercent), 25));
      return capped(percent, 25, "%", `${percent}% de 25% de um curso`);
    }
    case "voz-em-pratica":
      return capped(counts.distinctSpeakingActivities, 1, "speaking", `${Math.min(counts.distinctSpeakingActivities, 1)} de 1 speaking enviado`);
    case "voz-confiante":
      return capped(counts.distinctSpeakingActivities, 3, "speakings", `${Math.min(counts.distinctSpeakingActivities, 3)} de 3 speakings em atividades diferentes`);
    case "escuta-em-pratica":
      return capped(counts.distinctListeningActivities, 3, "escutas", `${Math.min(counts.distinctListeningActivities, 3)} de 3 escutas concluídas`);
    case "constancia-na-trilha":
      return capped(counts.streakDays, 7, "dias", `${Math.min(counts.streakDays, 7)} de 7 dias de sequência`);
    default:
      return null;
  }
}

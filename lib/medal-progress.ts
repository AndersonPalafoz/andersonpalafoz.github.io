import {
  MEDAL_THRESHOLDS,
  skillsCovered,
  type AutomaticMedalCode,
  type MedalCounts,
} from "@/lib/medal-triggers";

/**
 * Progresso parcial das medalhas automáticas, a partir das MESMAS contagens
 * e limiares que disparam os gatilhos (lib/medal-triggers.ts). Medalha manual
 * ou sem fonte de dado confiável não ganha barra inventada: progress = null.
 */
export type MedalProgress = {
  current: number;
  target: number;
  unit: string;
  label: string;
};

/** Compatibilidade: contagens parciais antigas completam com zero. */
export type MedalProgressCounts = Partial<MedalCounts> &
  Pick<
    MedalCounts,
    | "completedLessons"
    | "bestCoursePercent"
    | "distinctSpeakingActivities"
    | "distinctListeningActivities"
    | "streakDays"
  >;

function full(counts: MedalProgressCounts): MedalCounts {
  return {
    bestCourseTotalLessons: 0,
    distinctReadingActivities: 0,
    distinctWritingActivities: 0,
    writingRewrites: 0,
    distinctVocabularyActivities: 0,
    distinctGrammarActivities: 0,
    distinctQuizActivities: 0,
    certificates: 0,
    ...counts,
  };
}

function capped(current: number, target: number, unit: string, label: string): MedalProgress {
  return { current: Math.max(0, Math.min(current, target)), target, unit, label };
}

const LABELS: Record<AutomaticMedalCode, (counts: MedalCounts, target: number) => MedalProgress> = {
  "primeiro-passo": (c, t) =>
    capped(c.completedLessons, t, "aula", `${Math.min(c.completedLessons, t)} de ${t} aula concluída`),
  "trilha-iniciada": (c, t) => percentProgress(c.bestCoursePercent, t),
  "metade-do-caminho": (c, t) => percentProgress(c.bestCoursePercent, t),
  "curso-concluido": (c, t) => percentProgress(c.bestCoursePercent, t),
  "quatro-habilidades": (c, t) =>
    capped(skillsCovered(c), t, "habilidades", `${skillsCovered(c)} de ${t} habilidades praticadas`),
  "voz-em-pratica": (c, t) =>
    capped(c.distinctSpeakingActivities, t, "speaking", `${Math.min(c.distinctSpeakingActivities, t)} de ${t} speaking enviado`),
  "voz-confiante": (c, t) =>
    capped(c.distinctSpeakingActivities, t, "speakings", `${Math.min(c.distinctSpeakingActivities, t)} de ${t} speakings em atividades diferentes`),
  "voz-fluente": (c, t) =>
    capped(c.distinctSpeakingActivities, t, "speakings", `${Math.min(c.distinctSpeakingActivities, t)} de ${t} speakings em atividades diferentes`),
  "escuta-em-pratica": (c, t) =>
    capped(c.distinctListeningActivities, t, "escutas", `${Math.min(c.distinctListeningActivities, t)} de ${t} escutas concluídas`),
  "escuta-atenta": (c, t) =>
    capped(c.distinctListeningActivities, t, "escutas", `${Math.min(c.distinctListeningActivities, t)} de ${t} escutas concluídas`),
  "primeira-escrita": (c, t) =>
    capped(c.distinctWritingActivities, t, "texto", `${Math.min(c.distinctWritingActivities, t)} de ${t} texto entregue`),
  "escrita-em-destaque": (c, t) =>
    capped(c.distinctWritingActivities, t, "textos", `${Math.min(c.distinctWritingActivities, t)} de ${t} textos em atividades diferentes`),
  "revisao-que-fortalece": (c, t) =>
    capped(c.writingRewrites, t, "reescrita", `${Math.min(c.writingRewrites, t)} de ${t} reescrita entregue`),
  "leitor-em-pratica": (c, t) =>
    capped(c.distinctReadingActivities, t, "leituras", `${Math.min(c.distinctReadingActivities, t)} de ${t} leituras concluídas`),
  "explorador-do-vocabulario": (c, t) =>
    capped(c.distinctVocabularyActivities, t, "atividades", `${Math.min(c.distinctVocabularyActivities, t)} de ${t} atividades de vocabulário`),
  "mestre-da-gramatica": (c, t) =>
    capped(c.distinctGrammarActivities, t, "atividades", `${Math.min(c.distinctGrammarActivities, t)} de ${t} atividades de gramática com nota 70+`),
  "mente-afiada": (c, t) =>
    capped(c.distinctQuizActivities, t, "quizzes", `${Math.min(c.distinctQuizActivities, t)} de ${t} quizzes com nota 80+`),
  "conquista-certificada": (c, t) =>
    capped(c.certificates, t, "certificado", `${Math.min(c.certificates, t)} de ${t} certificado emitido`),
  "constancia-na-trilha": (c, t) =>
    capped(c.streakDays, t, "dias", `${Math.min(c.streakDays, t)} de ${t} dias de sequência`),
  "constancia-de-um-mes": (c, t) =>
    capped(c.streakDays, t, "dias", `${Math.min(c.streakDays, t)} de ${t} dias de sequência`),
  "dez-aulas": (c, t) => capped(c.completedLessons, t, "aulas", `${Math.min(c.completedLessons, t)} de ${t} aulas concluídas`),
  "vinte-e-cinco-aulas": (c, t) => capped(c.completedLessons, t, "aulas", `${Math.min(c.completedLessons, t)} de ${t} aulas concluídas`),
  "quase-la": (c, t) => percentProgress(c.bestCoursePercent, t),
  "leitor-assiduo": (c, t) => capped(c.distinctReadingActivities, t, "leituras", `${Math.min(c.distinctReadingActivities, t)} de ${t} leituras concluídas`),
  "tesouro-de-palavras": (c, t) => capped(c.distinctVocabularyActivities, t, "atividades", `${Math.min(c.distinctVocabularyActivities, t)} de ${t} atividades de vocabulário`),
  "escritor-em-ritmo": (c, t) => capped(c.distinctWritingActivities, t, "textos", `${Math.min(c.distinctWritingActivities, t)} de ${t} textos em atividades diferentes`),
  "tres-dias-seguidos": (c, t) => capped(c.streakDays, t, "dias", `${Math.min(c.streakDays, t)} de ${t} dias de sequência`),
  "duas-semanas-de-ritmo": (c, t) => capped(c.streakDays, t, "dias", `${Math.min(c.streakDays, t)} de ${t} dias de sequência`),
  "sessenta-dias-de-constancia": (c, t) => capped(c.streakDays, t, "dias", `${Math.min(c.streakDays, t)} de ${t} dias de sequência`),
  "precisao-maxima": (c, t) => capped(c.distinctQuizActivities, t, "quizzes", `${Math.min(c.distinctQuizActivities, t)} de ${t} quizzes com nota 80+`),
};

function percentProgress(bestCoursePercent: number, target: number): MedalProgress {
  const percent = Math.max(0, Math.min(Math.floor(bestCoursePercent), target));
  return capped(percent, target, "%", `${percent}% de ${target}% de um curso`);
}

export function medalProgressFor(code: string, counts: MedalProgressCounts): MedalProgress | null {
  if (!(code in MEDAL_THRESHOLDS)) return null;
  const automaticCode = code as AutomaticMedalCode;
  return LABELS[automaticCode](full(counts), MEDAL_THRESHOLDS[automaticCode]);
}

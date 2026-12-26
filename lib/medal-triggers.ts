/**
 * Gatilhos automáticos das medalhas: limiares e elegibilidade a partir das
 * MESMAS contagens reais do servidor que alimentam o progresso exibido
 * (lib/medal-progress.ts). Uma fonte de verdade: se o limiar muda aqui, o
 * progresso e a concessão mudam juntos.
 *
 * Contagens são sempre de registros persistidos (aulas/atividades/tentativas/
 * certificados), nunca de estado do navegador. Nota vazia (null) nunca conta
 * como nota: os filtros de nota mínima acontecem na consulta.
 */
export type MedalCounts = {
  completedLessons: number;
  /** Maior percentual de aulas concluídas em um único curso (0–100). */
  bestCoursePercent: number;
  /** Total de aulas do curso do melhor percentual (evita "100%" de curso de 1 aula). */
  bestCourseTotalLessons: number;
  distinctSpeakingActivities: number;
  distinctListeningActivities: number;
  distinctReadingActivities: number;
  distinctWritingActivities: number;
  /** Reescritas entregues (writing attemptNumber >= 2, status != draft). */
  writingRewrites: number;
  /** Atividades concluídas com metadata.skill = "vocabulary" (taxonomia do professor). */
  distinctVocabularyActivities: number;
  /** Atividades de gramática concluídas com nota >= 70. */
  distinctGrammarActivities: number;
  /** Quizzes concluídos com nota >= 80. */
  distinctQuizActivities: number;
  certificates: number;
  streakDays: number;
};

export const EMPTY_MEDAL_COUNTS: MedalCounts = {
  completedLessons: 0,
  bestCoursePercent: 0,
  bestCourseTotalLessons: 0,
  distinctSpeakingActivities: 0,
  distinctListeningActivities: 0,
  distinctReadingActivities: 0,
  distinctWritingActivities: 0,
  writingRewrites: 0,
  distinctVocabularyActivities: 0,
  distinctGrammarActivities: 0,
  distinctQuizActivities: 0,
  certificates: 0,
  streakDays: 0,
};

/** Limiares numéricos por código (progresso e concessão leem daqui). */
export const MEDAL_THRESHOLDS = {
  "primeiro-passo": 1,
  "trilha-iniciada": 25,
  "metade-do-caminho": 50,
  "curso-concluido": 100,
  "quatro-habilidades": 4,
  "voz-em-pratica": 1,
  "voz-confiante": 3,
  "voz-fluente": 10,
  "escuta-em-pratica": 3,
  "escuta-atenta": 10,
  "primeira-escrita": 1,
  "escrita-em-destaque": 3,
  "revisao-que-fortalece": 1,
  "leitor-em-pratica": 3,
  "explorador-do-vocabulario": 5,
  "mestre-da-gramatica": 5,
  "mente-afiada": 5,
  "conquista-certificada": 1,
  "constancia-na-trilha": 7,
  "constancia-de-um-mes": 30,
  "dez-aulas": 10,
  "vinte-e-cinco-aulas": 25,
  "quase-la": 75,
  "leitor-assiduo": 10,
  "tesouro-de-palavras": 15,
  "escritor-em-ritmo": 10,
  "tres-dias-seguidos": 3,
  "duas-semanas-de-ritmo": 14,
  "sessenta-dias-de-constancia": 60,
  "precisao-maxima": 10,
} as const;

export type AutomaticMedalCode = keyof typeof MEDAL_THRESHOLDS;

/** Mínimo de aulas para "curso concluído" não premiar curso de uma aula só. */
export const COURSE_COMPLETED_MIN_LESSONS = 4;

/** Quantas das 4 habilidades já têm prática registrada (0–4). */
export function skillsCovered(counts: MedalCounts): number {
  return [
    counts.distinctListeningActivities,
    counts.distinctSpeakingActivities,
    counts.distinctReadingActivities,
    counts.distinctWritingActivities,
  ].filter((value) => value >= 1).length;
}

function currentValue(code: AutomaticMedalCode, counts: MedalCounts): number {
  switch (code) {
    case "primeiro-passo":
    case "dez-aulas":
    case "vinte-e-cinco-aulas":
      return counts.completedLessons;
    case "trilha-iniciada":
    case "metade-do-caminho":
    case "curso-concluido":
    case "quase-la":
      return counts.bestCoursePercent;
    case "quatro-habilidades":
      return skillsCovered(counts);
    case "voz-em-pratica":
    case "voz-confiante":
    case "voz-fluente":
      return counts.distinctSpeakingActivities;
    case "escuta-em-pratica":
    case "escuta-atenta":
      return counts.distinctListeningActivities;
    case "primeira-escrita":
    case "escrita-em-destaque":
    case "escritor-em-ritmo":
      return counts.distinctWritingActivities;
    case "revisao-que-fortalece":
      return counts.writingRewrites;
    case "leitor-em-pratica":
    case "leitor-assiduo":
      return counts.distinctReadingActivities;
    case "explorador-do-vocabulario":
    case "tesouro-de-palavras":
      return counts.distinctVocabularyActivities;
    case "mestre-da-gramatica":
      return counts.distinctGrammarActivities;
    case "mente-afiada":
    case "precisao-maxima":
      return counts.distinctQuizActivities;
    case "conquista-certificada":
      return counts.certificates;
    case "constancia-na-trilha":
    case "constancia-de-um-mes":
    case "tres-dias-seguidos":
    case "duas-semanas-de-ritmo":
    case "sessenta-dias-de-constancia":
      return counts.streakDays;
  }
}

export function isMedalEligible(code: string, counts: MedalCounts): boolean {
  if (!(code in MEDAL_THRESHOLDS)) return false;
  const automaticCode = code as AutomaticMedalCode;
  if (automaticCode === "curso-concluido" && counts.bestCourseTotalLessons < COURSE_COMPLETED_MIN_LESSONS) {
    return false;
  }
  return currentValue(automaticCode, counts) >= MEDAL_THRESHOLDS[automaticCode];
}

/** Todos os códigos automáticos que as contagens atuais já satisfazem. */
export function eligibleMedalCodes(counts: MedalCounts): AutomaticMedalCode[] {
  return (Object.keys(MEDAL_THRESHOLDS) as AutomaticMedalCode[]).filter((code) =>
    isMedalEligible(code, counts),
  );
}

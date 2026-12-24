/**
 * Pilotos de lição presencial L1–L3 — MOLDE NÃO APROVADO.
 *
 * Incorporação segura do protótipo isolado de 24/12/2026: só a estrutura
 * (passos ESA/habilidade/tempo, checklists e travas de licença) entra no
 * site, e só na área do professor. Nenhum conteúdo de lição aprovado,
 * nenhum preço, nenhum gabarito e nenhuma transcrição vivem aqui — o
 * conteúdo real é decisão e preenchimento de Anderson (gate D-C1).
 * Nada deste módulo é servido ao aluno nem a página pública.
 */

export type PilotLessonStepSkeleton = {
  timing: "antes" | "durante" | "depois";
  esaStage: "engage" | "study" | "activate";
  skill: "listening" | "speaking" | "reading" | "writing" | "grammar" | "vocabulary";
  /** Estimativa do molde; Anderson ajusta ao aprovar o conteúdo. */
  minutes: number;
  /** O que Anderson preenche; o molde não inventa enunciado nem resposta. */
  fillIn: string;
};

export type PilotLessonSkeleton = {
  key: "tradicional-comecar-do-zero" | "esp-trabalho-entrevista";
  label: string;
  status: "MOLDE_NAO_APROVADO";
  /** Objetivo e palavras-alvo são placeholders até Anderson aprovar. */
  objectivePlaceholder: string;
  targetWordsPlaceholder: string;
  steps: PilotLessonStepSkeleton[];
};

const fill = (what: string) => `[Anderson preenche: ${what}]`;

/** Esqueleto comum L1: 9 passos, seis frentes, ESA sem regressão. */
function skeleton(finalSkill: "vocabulary" | "speaking"): PilotLessonStepSkeleton[] {
  return [
    { timing: "antes", esaStage: "engage", skill: "vocabulary", minutes: 5, fillIn: fill("pré-aula e palavras-alvo") },
    { timing: "durante", esaStage: "engage", skill: "speaking", minutes: 5, fillIn: fill("abertura ligada à vida do aluno") },
    { timing: "durante", esaStage: "study", skill: "listening", minutes: 10, fillIn: fill("áudio/roteiro e tarefa de escuta") },
    { timing: "durante", esaStage: "study", skill: "reading", minutes: 10, fillIn: fill("texto e tarefa de leitura") },
    { timing: "durante", esaStage: "study", skill: "grammar", minutes: 10, fillIn: fill("forma em contexto e prática guiada") },
    { timing: "durante", esaStage: "study", skill: "vocabulary", minutes: 5, fillIn: fill("fixação das palavras-alvo") },
    { timing: "durante", esaStage: "activate", skill: "speaking", minutes: 10, fillIn: fill("tarefa de fala usando a forma") },
    { timing: "durante", esaStage: "activate", skill: "writing", minutes: 5, fillIn: fill("tarefa curta de escrita") },
    { timing: "depois", esaStage: "activate", skill: finalSkill, minutes: finalSkill === "speaking" ? 15 : 10, fillIn: fill("fixação pós-aula") },
  ];
}

export const PILOT_LESSON_SKELETONS: PilotLessonSkeleton[] = [
  {
    key: "tradicional-comecar-do-zero",
    label: "Piloto tradicional — começar do zero (molde)",
    status: "MOLDE_NAO_APROVADO",
    objectivePlaceholder: fill("objetivo em linguagem simples, visível ao aluno"),
    targetWordsPlaceholder: fill("6 palavras-alvo da lição"),
    steps: skeleton("vocabulary"),
  },
  {
    key: "esp-trabalho-entrevista",
    label: "Piloto ESP — trabalho e entrevista (molde)",
    status: "MOLDE_NAO_APROVADO",
    objectivePlaceholder: fill("objetivo em linguagem simples, visível ao aluno"),
    targetWordsPlaceholder: fill("6 palavras-alvo da lição"),
    steps: skeleton("speaking"),
  },
];

/** L1 — tela da lição presencial (formato provado no protótipo, sem conteúdo). */
export const PILOT_L1_STUDENT_SCREEN_RULES = [
  "Um passo por tela: antes, durante e depois, com a etapa ESA atual nomeada e destacada.",
  "Objetivo em linguagem simples e palavras-alvo sempre visíveis.",
  "Rascunho de resposta salvo só no aparelho, com contador de palavras; sem correção automática fingida.",
  "Material do aluno nunca carrega gabarito, transcrição nem resposta/feedback do banco.",
  "Corpo de texto legível no celular, botões grandes, claro/escuro, sem rolagem horizontal.",
] as const;

/** L2 — imprimível e pacote offline da mesma fonte única. */
export const PILOT_L2_PRINT_OFFLINE_RULES = [
  "Fonte única estruturada gera digital, imprimível e offline — sem documento paralelo que diverge.",
  "Imprimível do aluno: A4 legível em preto e branco, mesmos enunciados do digital, espaço de resposta, sem gabarito e sem transcrição.",
  "Imprimível do professor é arquivo próprio: roteiro, plano B sem internet, transcrição e gabarito completo.",
  "QR de áudio só com URL real conferida e decisão de Anderson; nenhum link inventado.",
  "Menor fonte do imprimível no piso de legibilidade (12pt).",
] as const;

/** L3 — editor do professor: checklist de lacunas calculado da estrutura. */
export function pilotSkeletonGaps(skeletonLesson: PilotLessonSkeleton): string[] {
  const gaps: string[] = [];
  const skills = new Set(skeletonLesson.steps.map((step) => step.skill));
  const stages = new Set(skeletonLesson.steps.map((step) => step.esaStage));
  for (const skill of ["listening", "speaking", "reading", "writing", "grammar", "vocabulary"] as const) {
    if (!skills.has(skill)) gaps.push(`habilidade sem tarefa: ${skill}`);
  }
  for (const stage of ["engage", "study", "activate"] as const) {
    if (!stages.has(stage)) gaps.push(`etapa ESA ausente: ${stage}`);
  }
  // Conteúdo segue pendente por desenho: o molde não se declara pronto.
  gaps.push("conteúdo da lição não aprovado nem preenchido");
  gaps.push("mídia só em brief, sem arquivo licenciado");
  gaps.push("gabarito do professor a escrever em arquivo próprio, fora do material do aluno");
  return gaps;
}

export type MediaLicenseRecord = {
  source?: string;
  author?: string;
  license?: string;
  url?: string;
  checkedAt?: string;
  why?: string;
};

/**
 * Ficha de licença obrigatória (L3): nunca NC; ND só sem adaptar; BY-SA
 * bloqueado sem aprovação expressa de Anderson; URL https e porquê
 * nomeável são obrigatórios. Retorna a lista de vetos (vazia = sem veto,
 * ainda assim pendente de aprovação de Anderson).
 */
export function validateMediaLicenseRecord(
  record: MediaLicenseRecord | null | undefined,
  options: { adapted?: boolean; bySaApprovedByAnderson?: boolean } = {},
): string[] {
  if (!record) return ["ficha de licença ausente"];
  const errors: string[] = [];
  for (const field of ["source", "author", "license", "url", "checkedAt", "why"] as const) {
    if (!record[field] || !String(record[field]).trim()) errors.push(`campo obrigatório vazio: ${field}`);
  }
  const license = String(record.license || "").toUpperCase();
  if (/\bNC\b|NON-?COMMERCIAL|NÃO COMERCIAL/.test(license)) errors.push("licença NC proibida");
  if (/\bND\b|NO-?DERIV/.test(license) && options.adapted) errors.push("ND não pode ser adaptado");
  if (/BY-SA|SHARE-?ALIKE/.test(license) && !options.bySaApprovedByAnderson) {
    errors.push("BY-SA fora até aprovação expressa de Anderson");
  }
  if (record.url && !/^https:\/\//.test(record.url)) errors.push("URL da fonte deve ser https");
  return errors;
}

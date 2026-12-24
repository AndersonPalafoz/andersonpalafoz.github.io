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
  gaps.push("mídia licenciada registrada; binários aguardam upload e seleção segue sem aprovação");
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
  const isOwnWork = /own-?work|obra própria/i.test(String(record.license || ""));
  for (const field of ["source", "author", "license", "checkedAt", "why"] as const) {
    if (!record[field] || !String(record[field]).trim()) errors.push(`campo obrigatório vazio: ${field}`);
  }
  // URL da fonte é obrigatória para mídia externa; own-work não tem URL externa.
  if (!isOwnWork && (!record.url || !String(record.url).trim())) {
    errors.push("campo obrigatório vazio: url");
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

/** Rótulos em português para a tabela do molde (termo em inglês + sentido). */
export const PILOT_TIMING_LABELS = {
  antes: "Antes da aula",
  durante: "Durante a aula",
  depois: "Depois da aula",
} as const;

export const PILOT_ESA_LABELS = {
  engage: "Engage — despertar interesse",
  study: "Study — estudar a forma",
  activate: "Activate — usar de verdade",
} as const;

export const PILOT_SKILL_LABELS = {
  listening: "Listening (escuta)",
  speaking: "Speaking (fala)",
  reading: "Reading (leitura)",
  writing: "Writing (escrita)",
  grammar: "Grammar (gramática)",
  vocabulary: "Vocabulary (vocabulário)",
} as const;

export function pilotTotalMinutes(skeletonLesson: PilotLessonSkeleton): number {
  return skeletonLesson.steps.reduce((total, step) => total + step.minutes, 0);
}

/**
 * Fluxo de aprovação do molde: nada chega ao aluno antes do passo 4.
 * É descrição do processo, não registro de aprovação — nenhum passo
 * aqui marca conteúdo como aprovado.
 */
export const PILOT_APPROVAL_FLOW = [
  { step: 1, title: "Preencher o molde", detail: "Objetivo, palavras-alvo e enunciado de cada passo, no lugar dos placeholders.", owner: "Anderson" },
  { step: 2, title: "Selecionar mídia com ficha", detail: "Áudio, imagem, vídeo e texto real só com fonte, autor, licença, URL, data e porquê registrados.", owner: "Anderson aprova a seleção" },
  { step: 3, title: "Conferir lacunas e gabarito separado", detail: "Checklist sem item bloqueante; gabarito e transcrição só no arquivo do professor.", owner: "Revisão" },
  { step: 4, title: "Anderson aprova o conteúdo", detail: "Aprovação expressa da lição preenchida. Sem ela, continua molde não aprovado.", owner: "Anderson" },
  { step: 5, title: "Só então liberar ao aluno", detail: "Tela da lição, imprimível e offline gerados da mesma fonte única aprovada.", owner: "Publicação" },
] as const;

/** Checklist de aprovação: todos pendentes enquanto o molde não é preenchido. */
export const PILOT_APPROVAL_CHECKLIST = [
  { id: "objetivo-palavras", label: "Objetivo em linguagem simples e palavras-alvo preenchidos", blocking: true },
  { id: "enunciados", label: "Enunciado de cada um dos 9 passos escrito (sem placeholder)", blocking: true },
  { id: "quatro-habilidades", label: "Listening, speaking, reading e writing com tarefa real na lição", blocking: true },
  { id: "midia-licenciada", label: "Toda mídia com ficha de licença completa e porquê pedagógico", blocking: true },
  { id: "gabarito-separado", label: "Gabarito e transcrição só no material do professor, nunca no do aluno", blocking: true },
  { id: "imprimivel-offline", label: "Imprimível preto e branco e pacote offline conferidos no celular", blocking: false },
  { id: "aprovacao-expressa", label: "Aprovação expressa de Anderson registrada para esta lição", blocking: true },
] as const;

/** Glossário curto dos termos da página, para não depender de jargão. */
export const PILOT_GLOSSARY = [
  { term: "Molde", meaning: "Estrutura pronta sem conteúdo aprovado. Serve para preencher e revisar; não é lição para o aluno." },
  { term: "ESA", meaning: "Engage (despertar interesse) → Study (estudar a forma) → Activate (usar a língua de verdade), nessa ordem." },
  { term: "ESP", meaning: "Inglês para fins específicos: lição montada para um uso concreto, como entrevista de emprego." },
  { term: "L1 / L2 / L3", meaning: "L1 tela da lição do aluno; L2 imprimível e offline da mesma fonte; L3 editor e checklist do professor." },
  { term: "Ficha de licença", meaning: "Registro por arquivo: fonte, autor, licença, URL, data de conferência e porquê pedagógico da mídia." },
  { term: "NC / ND / BY-SA", meaning: "NC proíbe uso comercial (vetado aqui); ND proíbe adaptar; BY-SA exige compartilhar igual e só entra com aprovação expressa." },
  { term: "Gabarito", meaning: "Respostas esperadas. Vive só no material do professor, nunca no material ou na tela do aluno." },
] as const;

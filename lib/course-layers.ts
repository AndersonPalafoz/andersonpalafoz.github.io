/**
 * Camadas pedagógicas do curso (fundação local, 23/12/2026).
 *
 * Quatro camadas separadas, para gabarito nunca vazar para aluno:
 * 1. material_aluno     — o que o aluno estuda/usa (antes/durante/depois)
 * 2. material_professor — gabarito, respostas comentadas, notas de condução
 * 3. plano_curso        — documento formal do curso (aluno só vê resumo)
 * 4. plano_aula_roteiro — plano da sessão + roteiro passo a passo (só professor)
 *
 * Regra dura: permissão é filtrada no SERVIDOR por audiência; esconder na
 * tela não basta. `sanitizeForStudent` é a última linha de defesa do
 * payload: remove qualquer campo de professor mesmo se a consulta errar.
 */

import { isAdminRole, type EffectiveRole } from "./role-capabilities";

export type MaterialAudience = "aluno" | "professor";

export type CourseLayer =
  | "material_aluno"
  | "material_professor"
  | "plano_curso"
  | "plano_aula_roteiro";

export type SessionPhase = "antes" | "durante" | "depois" | "fechamento" | "referencia";

export type MaterialKind =
  | "worksheet"
  | "slides_aluno"
  | "slides_professor"
  | "audio"
  | "video"
  | "leitura"
  | "referencia"
  | "gabarito"
  | "extra"
  | "rubrica"
  | "outro";

/** Tipos que são, por natureza, só do professor. */
export const TEACHER_ONLY_KINDS: ReadonlySet<MaterialKind> = new Set([
  "slides_professor",
  "gabarito",
  "rubrica",
]);

export const SESSION_PHASES: readonly SessionPhase[] = [
  "antes",
  "durante",
  "depois",
  "fechamento",
  "referencia",
];

export const SESSION_PHASE_LABELS: Record<SessionPhase, string> = {
  antes: "Antes da sessão",
  durante: "Durante a sessão",
  depois: "Depois da sessão",
  fechamento: "Fechamento",
  referencia: "Referência do curso",
};

export function isMaterialAudience(value: unknown): value is MaterialAudience {
  return value === "aluno" || value === "professor";
}

export function isSessionPhase(value: unknown): value is SessionPhase {
  return typeof value === "string" && (SESSION_PHASES as readonly string[]).includes(value);
}

/**
 * Audiência efetiva de um material. Material antigo sem audiência é do
 * aluno (comportamento de hoje), EXCETO tipo só-do-professor: gabarito
 * sem audiência marcada continua sendo do professor — nunca o contrário.
 */
export function effectiveAudience(input: {
  audience?: unknown;
  kind?: unknown;
}): MaterialAudience {
  if (typeof input.kind === "string" && TEACHER_ONLY_KINDS.has(input.kind as MaterialKind)) {
    return "professor";
  }
  return isMaterialAudience(input.audience) ? input.audience : "aluno";
}

/** Valida combinação audiência × tipo. Retorna erro ou null. */
export function validateMaterialLayerFields(input: {
  audience?: unknown;
  kind?: unknown;
  phase?: unknown;
}): string | null {
  if (input.audience !== undefined && input.audience !== null && !isMaterialAudience(input.audience)) {
    return "Audiência do material inválida (aluno ou professor).";
  }
  if (
    typeof input.kind === "string" &&
    TEACHER_ONLY_KINDS.has(input.kind as MaterialKind) &&
    input.audience === "aluno"
  ) {
    return "Gabarito, rubrica e slides do professor nunca são material do aluno.";
  }
  if (input.phase !== undefined && input.phase !== null && !isSessionPhase(input.phase)) {
    return "Fase da sessão inválida (antes, durante, depois, fechamento ou referência).";
  }
  return null;
}

export interface LayerActor {
  /** Papel efetivo ou persistido; normalizado internamente. */
  role?: string | null;
  /** Professor dono/atribuído ao curso/turma em questão. */
  isCourseTeacher?: boolean;
  /** Aluno matriculado/liberado neste curso. */
  isEnrolled?: boolean;
}

function isTeacherActor(actor: LayerActor): boolean {
  return actor.role === "professor" && actor.isCourseTeacher === true;
}

/**
 * Quem pode VER cada camada.
 * - material_aluno: aluno matriculado, professor do curso, admin/superadmin.
 * - material_professor / plano_aula_roteiro: professor do curso e admin. Aluno nunca.
 * - plano_curso (documento inteiro): professor do curso e admin.
 *   Resumo público é outra projeção (`publicCoursePlanSummary`), não esta.
 */
export function canViewLayer(layer: CourseLayer, actor: LayerActor): boolean {
  if (isAdminRole(actor.role)) return true;
  if (isTeacherActor(actor)) return true;
  if (layer === "material_aluno") return actor.isEnrolled === true;
  return false;
}

/** Quem pode CRIAR/EDITAR cada camada: professor do curso e admin. */
export function canEditLayer(_layer: CourseLayer, actor: LayerActor): boolean {
  if (isAdminRole(actor.role)) return true;
  return isTeacherActor(actor);
}

/** Filtra uma lista de materiais para o que o ator pode ver. */
export function filterMaterialsForActor<T extends { audience?: unknown; kind?: unknown }>(
  materials: readonly T[],
  actor: LayerActor,
): T[] {
  return materials.filter((material) => {
    const layer: CourseLayer =
      effectiveAudience(material) === "professor" ? "material_professor" : "material_aluno";
    return canViewLayer(layer, actor);
  });
}

/**
 * Campos que nunca podem ir num payload de aluno, mesmo que a consulta
 * traga a linha inteira. Defesa em profundidade além do filtro por audiência.
 */
export const TEACHER_ONLY_FIELDS = [
  "audience",
  "answerKey",
  "gabarito",
  "teacherNotes",
  "objectiveTeacher",
  "scriptSteps",
  "planB",
  "rubricInternal",
  "syllabusInternal",
] as const;

/** Remove campos de professor de um objeto antes de responder ao aluno. */
export function sanitizeForStudent<T extends Record<string, unknown>>(row: T): Partial<T> {
  const clean: Record<string, unknown> = { ...row };
  for (const field of TEACHER_ONLY_FIELDS) delete clean[field];
  return clean as Partial<T>;
}

/* ------------------------------------------------------------------ */
/* Plano de curso, plano de aula e roteiro (molde, sem conteúdo)       */
/* ------------------------------------------------------------------ */

export interface CoursePlan {
  /** Justificativa/resumo do curso. */
  summary?: string;
  generalObjectives?: string[];
  expectedOutcome?: string;
  /** Metodologia por modalidade (texto de Anderson). */
  methodology?: string;
  /** Avaliação: formativa, fechamento, critério, frequência. */
  assessment?: string;
  /** Referências/bibliografia — só o que Anderson indicar. */
  references?: string[];
  version?: number;
}

export interface ScriptStep {
  title: string;
  /** Tempo previsto em minutos (molde; Anderson ajusta). */
  minutes?: number;
  /** Instrução/fala sugerida ao professor. */
  instruction?: string;
  /** O que projetar/mostrar neste passo. */
  show?: string;
  /** Variação online × presencial, quando a sessão roda nas duas. */
  variation?: string;
}

export interface LessonPlan {
  /** Objetivo comunicativo, visível ao aluno ("ao final, você consegue…"). */
  objectiveStudent?: string;
  /** Objetivo de linguagem/tarefa-alvo. Só professor. */
  objectiveTeacher?: string;
  content?: string;
  assessment?: string;
  /** Roteiro operacional passo a passo. Só professor. */
  scriptSteps?: ScriptStep[];
  /** Plano B: turma atrasada, tecnologia falhando etc. Só professor. */
  planB?: string;
  version?: number;
}

/** O que falta para o plano de curso estar completo (checklist do professor). */
export function coursePlanGaps(plan: CoursePlan | null | undefined): string[] {
  const gaps: string[] = [];
  if (!plan?.summary?.trim()) gaps.push("resumo/justificativa");
  if (!plan?.generalObjectives?.length) gaps.push("objetivos gerais");
  if (!plan?.expectedOutcome?.trim()) gaps.push("resultado esperado");
  if (!plan?.methodology?.trim()) gaps.push("metodologia");
  if (!plan?.assessment?.trim()) gaps.push("avaliação");
  return gaps;
}

/** O que falta para plano de aula + roteiro da sessão estarem completos. */
export function lessonPlanGaps(plan: LessonPlan | null | undefined): string[] {
  const gaps: string[] = [];
  if (!plan?.objectiveStudent?.trim()) gaps.push("objetivo do aluno");
  if (!plan?.objectiveTeacher?.trim()) gaps.push("objetivo do professor");
  if (!plan?.scriptSteps?.length) gaps.push("roteiro passo a passo");
  if (plan?.scriptSteps?.some((step) => !step.title?.trim())) {
    gaps.push("passo do roteiro sem título");
  }
  return gaps;
}

/** Tempo total previsto do roteiro, em minutos (passos sem tempo contam 0). */
export function scriptTotalMinutes(plan: LessonPlan | null | undefined): number {
  return (plan?.scriptSteps ?? []).reduce(
    (total, step) => total + (Number.isFinite(step.minutes) ? Math.max(0, step.minutes ?? 0) : 0),
    0,
  );
}

/**
 * Resumo público do plano de curso para a vitrine: objetivos e resultado,
 * sem metodologia interna, avaliação detalhada nem referências do professor.
 */
export function publicCoursePlanSummary(plan: CoursePlan | null | undefined) {
  if (!plan) return null;
  return {
    summary: plan.summary?.trim() || null,
    generalObjectives: plan.generalObjectives ?? [],
    expectedOutcome: plan.expectedOutcome?.trim() || null,
  };
}

/**
 * Congelamento de versão por turma (decisão D34, recomendação do plano):
 * turma em andamento fica na versão que começou; correção de erro entra
 * na hora, melhoria só na próxima turma.
 */
export function resolveFrozenVersion(input: {
  turmaVersion: number;
  currentVersion: number;
  changeKind: "correcao_erro" | "melhoria";
}): number {
  if (input.changeKind === "correcao_erro") return input.currentVersion;
  return input.turmaVersion;
}

export type { EffectiveRole };

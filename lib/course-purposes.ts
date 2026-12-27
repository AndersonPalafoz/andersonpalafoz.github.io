/**
 * Eixo de FINALIDADE pedagógica dos cursos (fundação local, 23/12/2026).
 *
 * Não confundir com `lib/course-types.ts`: lá mora o eixo de ENTREGA
 * (EAD fechado, híbrido, particular, externo, presencial). Aqui mora o
 * eixo pedagógico pedido por Anderson: Inglês Tradicional × Inglês para
 * Fins Específicos (ESP). Os eixos são ortogonais — um ESP pode ser EAD
 * assistido, semipresencial, presencial ou particular; um tradicional idem.
 *
 * Nada aqui classifica curso existente automaticamente: `purpose` nulo =
 * não classificado, até Anderson olhar um a um.
 */

export type CoursePurpose = "tradicional" | "fins_especificos";

export interface CoursePurposeDefinition {
  id: CoursePurpose;
  label: string;
  shortLabel: string;
  description: string;
}

export const COURSE_PURPOSE_DEFINITIONS: Record<CoursePurpose, CoursePurposeDefinition> = {
  tradicional: {
    id: "tradicional",
    label: "Inglês Tradicional",
    shortLabel: "Tradicional",
    description:
      "Progressão geral por nível, quatro habilidades, gramática, vocabulário e pronúncia em espiral, como curso de idiomas clássico.",
  },
  fins_especificos: {
    id: "fins_especificos",
    label: "Inglês para Fins Específicos",
    shortLabel: "Fins Específicos",
    description:
      "Inglês para uma finalidade concreta, organizado por situações e tarefas-alvo do mundo real do aluno.",
  },
};

export const COURSE_PURPOSE_OPTIONS = Object.values(COURSE_PURPOSE_DEFINITIONS);

/**
 * Áreas ESP iniciais aprovadas por Anderson em 23/12/2026 (D2): só
 * trabalho/entrevista e viagem/conversação. Jovens e reforço escolar é
 * tradicional (progressão escolar), não área ESP. Novas áreas só com
 * aprovação dele.
 */
export const ESP_AREAS = [
  { id: "trabalho_e_entrevista", label: "Trabalho e entrevista" },
  { id: "viagem_e_conversacao", label: "Viagem e conversação" },
] as const;

export type EspArea = (typeof ESP_AREAS)[number]["id"];

export function isCoursePurpose(value: unknown): value is CoursePurpose {
  return value === "tradicional" || value === "fins_especificos";
}

export function isEspArea(value: unknown): value is EspArea {
  return ESP_AREAS.some((area) => area.id === value);
}

export function getEspAreaLabel(value: unknown): string | null {
  return ESP_AREAS.find((area) => area.id === value)?.label ?? null;
}

/**
 * Valida finalidade × área. Retorna mensagem de erro ou null.
 * - purpose nulo/ausente: válido (curso ainda não classificado).
 * - ESP exige área conhecida; tradicional não pode ter área.
 */
export function validateCoursePurposeFields(input: {
  purpose?: unknown;
  espArea?: unknown;
}): string | null {
  const { purpose, espArea } = input;
  if (purpose === null || purpose === undefined || purpose === "") {
    if (espArea) return "Área de fins específicos só existe em curso de fins específicos.";
    return null;
  }
  if (!isCoursePurpose(purpose)) return "Finalidade de curso inválida.";
  if (purpose === "fins_especificos") {
    if (!espArea) return "Curso de fins específicos precisa de uma área.";
    if (!isEspArea(espArea)) return "Área de fins específicos inválida.";
  }
  if (purpose === "tradicional" && espArea) {
    return "Curso tradicional não tem área de fins específicos.";
  }
  return null;
}

/**
 * Modalidade exibida ao aluno, DERIVADA do eixo de entrega existente
 * (courseType + syncModality), sem coluna nova no piloto:
 * - tipo 1 (EAD fechado, sem encontros)        → EAD pleno (assíncrono)
 * - tipo 2 + encontro online                   → EAD assistido (síncrono)
 * - tipo 2 + encontro presencial               → Semipresencial
 * - tipo 5                                     → Presencial com conteúdo online
 * - tipo 3/4                                   → contratação (particular/externo),
 *   etiqueta própria; encontro online ao vivo pode ser mostrado à parte.
 */
export type DisplayModality =
  | "ead_pleno"
  | "ead_assistido"
  | "semipresencial"
  | "presencial_com_online"
  | "particular"
  | "externo";

export const DISPLAY_MODALITY_LABELS: Record<DisplayModality, string> = {
  ead_pleno: "Online no seu ritmo",
  ead_assistido: "EAD assistido",
  semipresencial: "Semipresencial",
  presencial_com_online: "Presencial com conteúdo online",
  particular: "Particular",
  externo: "Externo / Corporativo",
};

export function deriveDisplayModality(input: {
  courseType?: unknown;
  syncModality?: unknown;
}): DisplayModality {
  const type = Number(input.courseType);
  const sync = typeof input.syncModality === "string" ? input.syncModality : "none";
  switch (type) {
    case 2:
      if (sync === "presencial") return "semipresencial";
      if (sync === "online_group" || sync === "online_individual") return "ead_assistido";
      return "ead_pleno";
    case 3:
      return "particular";
    case 4:
      return "externo";
    case 5:
      return "presencial_com_online";
    case 1:
    default:
      return "ead_pleno";
  }
}

/** Modalidades com encontro ao vivo contam presença; EAD pleno, não. */
export function modalityHasLiveMeeting(modality: DisplayModality): boolean {
  return modality !== "ead_pleno";
}

/** Decisões D1–D6 e pilotos aprovados por Anderson em 23/12/2026. */
export const COURSE_PILOTS = {
  tradicional: { objectiveSlug: "comecar-do-zero", label: "Começar do zero / nível inicial", purpose: "tradicional", espArea: null },
  finsEspecificos: { objectiveSlug: "trabalho-e-entrevista", label: "Trabalho e entrevista", purpose: "fins_especificos", espArea: "trabalho_e_entrevista" },
} as const;

/** D3: tradicional usa trilha própria por nível; molde vazio, sem ementa inventada. */
export const TRADITIONAL_TRAIL_MODEL = { source: "trilha_propria_por_nivel", sessions: [] } as const;

/** D4: análise de necessidades curta, preenchida com Anderson na experimental. */
export const ESP_NEEDS_ANALYSIS_FIELDS = [
  { id: "objetivo", label: "Objetivo", required: true },
  { id: "contexto_de_uso", label: "Contexto de uso", required: true },
  { id: "nivel_atual", label: "Nível atual", required: true },
  { id: "prazo", label: "Prazo", required: true },
] as const;
export const ESP_NEEDS_ANALYSIS_VISIBILITY = "area_interna" as const;

/** D6: particular reusa fluxo de turma com capacidade 1. */
export function isSingleStudentClass(input: { courseType?: unknown; capacity?: unknown }): boolean {
  return Number(input.courseType) === 3 && Number(input.capacity) === 1;
}

/** D5: no piloto, ESP não entra em EAD pleno; tradicional pode. */
export function validatePurposeModality(input: {
  purpose?: unknown;
  courseType?: unknown;
  syncModality?: unknown;
}): string | null {
  if (input.purpose !== "fins_especificos") return null;
  return deriveDisplayModality(input) === "ead_pleno"
    ? "No piloto, curso de fins específicos não entra em EAD pleno: use EAD assistido, semipresencial, presencial com conteúdo online ou particular."
    : null;
}

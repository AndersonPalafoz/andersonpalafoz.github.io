/**
 * Completude de uma aula (24/12/2026, conta de testes).
 *
 * Aula-casca (só título, sem vídeo/texto/atividades/materiais) chegava ao
 * aluno como página cheia de seções vazias e botões desabilitados — e ainda
 * podia ser "concluída", gerando progresso/medalha sem conteúdo. Este
 * helper é a fonte única do que a aula realmente tem: a tela do aluno só
 * mostra seção com conteúdo, o servidor não conclui aula vazia e o admin
 * enxerga o selo "sem conteúdo" para preencher ou remover a casca.
 */
import { esaChecklist, type EsaStage } from "@/lib/esa";
import { getLessonBody, getLessonPedagogy, hasLessonPedagogy } from "@/lib/lesson-pedagogy";

export type LessonContentInput = {
  title?: string | null;
  description?: string | null;
  content?: string | null;
  videoUrl?: string | null;
  audioUrl?: string | null;
  pedagogy?: { learningObjectives: string[]; evidenceOfLearning: string[] } | null;
  activities?: Array<{ type: string; esaStage?: string | null; metadata?: unknown }> | null;
  materialCount?: number | null;
  /** Áudio do curso também alimenta o listening da aula. */
  courseAudioUrl?: string | null;
};

export type LessonContentAssessment = {
  hasVideo: boolean;
  hasAudio: boolean;
  hasDescription: boolean;
  hasBody: boolean;
  hasPedagogy: boolean;
  activityCount: number;
  hasListening: boolean;
  hasSpeaking: boolean;
  hasWriting: boolean;
  hasReading: boolean;
  materialCount: number;
  esaPresent: EsaStage[];
  esaMissing: EsaStage[];
  /** Nada para o aluno fazer/ler/ouvir: casca. */
  isEmpty: boolean;
  /** Rótulos pt-BR do que falta (admin/professor, não promessa ao aluno). */
  missing: string[];
};

const nonEmpty = (value: string | null | undefined) => Boolean(value?.trim());

export function assessLessonContent(input: LessonContentInput): LessonContentAssessment {
  const activities = input.activities ?? [];
  const pedagogy = input.pedagogy ?? getLessonPedagogy(input.content);
  const checklist = esaChecklist(activities);
  const materialCount = Math.max(0, input.materialCount ?? 0);

  const assessment: LessonContentAssessment = {
    hasVideo: nonEmpty(input.videoUrl),
    hasAudio: nonEmpty(input.audioUrl) || nonEmpty(input.courseAudioUrl),
    hasDescription: nonEmpty(input.description),
    hasBody: nonEmpty(getLessonBody(input.content)),
    hasPedagogy: hasLessonPedagogy(pedagogy),
    activityCount: activities.length,
    hasListening: activities.some((activity) => activity.type === "listening"),
    hasSpeaking: activities.some((activity) => activity.type === "speaking"),
    hasWriting: activities.some((activity) => activity.type === "writing"),
    hasReading: activities.some((activity) => activity.type === "reading"),
    materialCount,
    esaPresent: checklist.present,
    esaMissing: checklist.missing,
    isEmpty: false,
    missing: [],
  };

  assessment.isEmpty =
    !assessment.hasVideo &&
    !assessment.hasAudio &&
    !assessment.hasDescription &&
    !assessment.hasBody &&
    !assessment.hasPedagogy &&
    assessment.activityCount === 0 &&
    materialCount === 0;

  if (!assessment.hasVideo) assessment.missing.push("vídeo");
  if (!assessment.hasBody && !assessment.hasDescription) assessment.missing.push("texto/orientações");
  if (assessment.activityCount === 0) assessment.missing.push("atividades");
  if (!assessment.hasListening) assessment.missing.push("listening");
  else if (!assessment.hasAudio) assessment.missing.push("áudio do listening");
  if (!assessment.hasSpeaking) assessment.missing.push("speaking");
  if (materialCount === 0) assessment.missing.push("materiais");
  if (checklist.missing.length > 0) {
    assessment.missing.push(`etapas ESA: ${checklist.missing.join(", ")}`);
  }

  return assessment;
}

/** Título-casca criado por seed/editor sem nome real da aula. */
export function isGenericLessonTitle(title: string | null | undefined): boolean {
  const normalized = (title ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalized) return true;
  return /^(aula|lesson|lição|licao|unit|unidade|sem título|sem titulo|untitled|nova aula)( \d+)?$/.test(normalized);
}

/**
 * Título exibido ao aluno: título real manda; título-casca vira
 * "Módulo — Aula N" (só fatos já cadastrados, nada inventado).
 */
export function lessonDisplayTitle(input: {
  title?: string | null;
  order?: number | null;
  moduleTitle?: string | null;
}): string {
  const title = input.title?.trim();
  if (title && !isGenericLessonTitle(title)) return title;
  const orderLabel = input.order && input.order > 0 ? `Aula ${input.order}` : "Aula";
  const moduleTitle = input.moduleTitle?.trim();
  if (moduleTitle && !isGenericLessonTitle(moduleTitle)) return `${moduleTitle} — ${orderLabel}`;
  return orderLabel;
}

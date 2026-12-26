/**
 * Trilha aula a aula (Fase 2 do plano Tradicional × ESP, 23/12/2026).
 *
 * Lógica pura sobre a fundação (`course-purposes` + `course-layers`):
 * validação do payload da sessão, projeção do aluno (nunca contém campo
 * do professor) e agrupamento de materiais/atividades por sessão/fase.
 * Permissão de verdade é do servidor (rotas em app/api/.../trilha);
 * aqui só mora a forma dos dados, testável sem banco.
 */

import {
  effectiveAudience,
  filterMaterialsForActor,
  isSessionPhase,
  lessonPlanGaps,
  sanitizeForStudent,
  scriptTotalMinutes,
  type LayerActor,
  type ScriptStep,
  type SessionPhase,
} from "./course-layers";

export type SessionStatus = "draft" | "ready";

export interface TrailSessionInput {
  title?: unknown;
  order?: unknown;
  moduleId?: unknown;
  lessonId?: unknown;
  objectiveStudent?: unknown;
  objectiveTeacher?: unknown;
  content?: unknown;
  assessment?: unknown;
  scriptSteps?: unknown;
  planB?: unknown;
  durationMinutes?: unknown;
  status?: unknown;
}

export interface TrailSessionData {
  title: string;
  order?: number;
  moduleId: number | null;
  lessonId: number | null;
  objectiveStudent: string | null;
  objectiveTeacher: string | null;
  content: string | null;
  assessment: string | null;
  scriptSteps: ScriptStep[] | null;
  planB: string | null;
  durationMinutes: number | null;
  status: SessionStatus;
}

function textOrNull(value: unknown, max: number): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.length > max) return undefined;
  return trimmed || null;
}

function idOrNull(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export function parseScriptSteps(value: unknown): ScriptStep[] | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (!Array.isArray(value) || value.length > 60) return undefined;
  const steps: ScriptStep[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") return undefined;
    const step = raw as Record<string, unknown>;
    const title = typeof step.title === "string" ? step.title.trim() : "";
    if (!title || title.length > 255) return undefined;
    const minutes =
      step.minutes === undefined || step.minutes === null
        ? undefined
        : Number(step.minutes);
    if (minutes !== undefined && (!Number.isFinite(minutes) || minutes < 0 || minutes > 600)) {
      return undefined;
    }
    const optional = (field: unknown) =>
      typeof field === "string" && field.trim() ? field.trim().slice(0, 4000) : undefined;
    steps.push({
      title,
      ...(minutes !== undefined ? { minutes } : {}),
      ...(optional(step.instruction) ? { instruction: optional(step.instruction) } : {}),
      ...(optional(step.show) ? { show: optional(step.show) } : {}),
      ...(optional(step.variation) ? { variation: optional(step.variation) } : {}),
    });
  }
  return steps.length ? steps : null;
}

/**
 * Valida e normaliza o payload de sessão. `partial` = edição (PATCH):
 * campos ausentes não são tocados; título/status, se vierem, valem.
 * Sessão `ready` exige objetivo do aluno (recomendação D7/D9 do plano:
 * aluno vê objetivo comunicativo; roteiro/objetivo do professor são
 * checklist, não trava — lacunas voltam em `gaps` para o professor).
 */
export function parseTrailSessionPayload(
  input: TrailSessionInput,
  options: { partial?: boolean } = {},
): { data: Partial<TrailSessionData>; gaps: string[] } | { error: string } {
  const data: Partial<TrailSessionData> = {};

  if (!options.partial || input.title !== undefined) {
    const title = typeof input.title === "string" ? input.title.trim() : "";
    if (!title || title.length > 255) {
      return { error: "Informe o título da sessão (até 255 caracteres)." };
    }
    data.title = title;
  }
  if (input.order !== undefined) {
    const order = Number(input.order);
    if (!Number.isInteger(order) || order < 1 || order > 10000) {
      return { error: "Ordem da sessão inválida." };
    }
    data.order = order;
  }
  for (const field of ["moduleId", "lessonId"] as const) {
    const parsed = idOrNull(input[field]);
    if (input[field] !== undefined && parsed === undefined) {
      return { error: field === "moduleId" ? "Módulo inválido." : "Aula inválida." };
    }
    if (parsed !== undefined) data[field] = parsed;
  }
  const textFields = [
    ["objectiveStudent", 2000],
    ["objectiveTeacher", 2000],
    ["content", 20000],
    ["assessment", 4000],
    ["planB", 4000],
  ] as const;
  for (const [field, max] of textFields) {
    const parsed = textOrNull(input[field], max);
    if (input[field] !== undefined && parsed === undefined) {
      return { error: `Campo ${field} inválido ou longo demais.` };
    }
    if (parsed !== undefined) data[field] = parsed;
  }
  const steps = parseScriptSteps(input.scriptSteps);
  if (input.scriptSteps !== undefined && steps === undefined) {
    return { error: "Roteiro inválido: cada passo precisa de título e tempo válido." };
  }
  if (steps !== undefined) data.scriptSteps = steps;

  if (input.durationMinutes !== undefined) {
    if (input.durationMinutes === null || input.durationMinutes === "") {
      data.durationMinutes = null;
    } else {
      const minutes = Number(input.durationMinutes);
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
        return { error: "Duração da sessão inválida (1–1440 minutos)." };
      }
      data.durationMinutes = minutes;
    }
  }
  if (input.status !== undefined) {
    if (input.status !== "draft" && input.status !== "ready") {
      return { error: "Status da sessão inválido (rascunho ou pronta)." };
    }
    data.status = input.status;
  } else if (!options.partial) {
    data.status = "draft";
  }
  if (data.status === "ready" && !options.partial && !data.objectiveStudent) {
    return { error: "Sessão pronta precisa do objetivo do aluno." };
  }

  const gaps = lessonPlanGaps({
    objectiveStudent: data.objectiveStudent ?? undefined,
    objectiveTeacher: data.objectiveTeacher ?? undefined,
    scriptSteps: data.scriptSteps ?? undefined,
  });
  return { data, gaps };
}

/* ------------------------------------------------------------------ */
/* Projeções                                                           */
/* ------------------------------------------------------------------ */

export interface TrailSessionRow {
  id: number;
  courseId: number;
  moduleId: number | null;
  lessonId: number | null;
  order: number;
  title: string;
  objectiveStudent: string | null;
  objectiveTeacher: string | null;
  content: string | null;
  assessment: string | null;
  scriptSteps: unknown;
  planB: string | null;
  durationMinutes: number | null;
  status: string;
  version: number;
  /** Título do módulo, quando a sessão/aula pertence a um (exibição). */
  moduleTitle?: string | null;
}

export interface TrailMaterialRow {
  id: number;
  title: string;
  description: string | null;
  category: string;
  level: string;
  fileUrl: string | null;
  sessionId: number | null;
  lessonId?: number | null;
  phase: string | null;
  audience: string | null;
  kind: string | null;
  version: number;
  printInClass: boolean;
  downloadable: boolean;
  altText: string | null;
}

export interface TrailActivityRow {
  id: number;
  title: string;
  description: string | null;
  type: string;
  dueDate: Date | string | null;
  sessionId: number | null;
  phase: string | null;
  required: boolean;
  graded: boolean;
  lessonId?: number | null;
  /** Vínculo legado atividade↔aula (`metadata.lessonId`); nunca vai ao aluno. */
  metadata?: unknown;
}

function phaseOf(value: string | null): SessionPhase | null {
  return isSessionPhase(value) ? value : null;
}

function groupBySession<T extends { sessionId: number | null }>(rows: readonly T[]) {
  const map = new Map<number, T[]>();
  for (const row of rows) {
    if (row.sessionId === null) continue;
    const list = map.get(row.sessionId) ?? [];
    list.push(row);
    map.set(row.sessionId, list);
  }
  return map;
}

/** Visão do professor: sessão inteira + camadas agrupadas + lacunas. */
export function teacherTrailProjection(
  sessions: readonly TrailSessionRow[],
  materials: readonly TrailMaterialRow[],
  activities: readonly TrailActivityRow[],
) {
  const materialsBySession = groupBySession(materials);
  const activitiesBySession = groupBySession(activities);
  return [...sessions]
    .sort((a, b) => a.order - b.order)
    .map((session) => {
      const steps = parseScriptSteps(session.scriptSteps) ?? [];
      return {
        ...session,
        scriptSteps: steps,
        scriptTotalMinutes: scriptTotalMinutes({ scriptSteps: steps }),
        gaps: lessonPlanGaps({
          objectiveStudent: session.objectiveStudent ?? undefined,
          objectiveTeacher: session.objectiveTeacher ?? undefined,
          scriptSteps: steps,
        }),
        materials: (materialsBySession.get(session.id) ?? []).map((material) => ({
          ...material,
          audience: effectiveAudience(material),
          phase: phaseOf(material.phase),
        })),
        activities: (activitiesBySession.get(session.id) ?? []).map((activity) => {
          const rest = { ...activity };
          delete rest.metadata;
          return { ...rest, phase: phaseOf(activity.phase) };
        }),
      };
    });
}

/**
 * Visão do aluno: só sessão pronta, só objetivo do aluno, só material do
 * aluno (filtro por audiência + sanitize), atividade sem metadado interno.
 * A URL crua do arquivo NUNCA vai neste payload (M4): material baixável
 * ganha só `downloadPath`, o caminho da rota de download (POST), que
 * confere acesso e devolve token assinado curto para o proxy — igual ao
 * resto da plataforma. Material não baixável não ganha caminho (D30).
 */
export function studentTrailProjection(
  sessions: readonly TrailSessionRow[],
  materials: readonly TrailMaterialRow[],
  activities: readonly TrailActivityRow[],
  actor: LayerActor = { isEnrolled: true },
) {
  const visibleMaterials = filterMaterialsForActor(materials, {
    ...actor,
    role: actor.role === "professor" ? "student" : actor.role,
    isCourseTeacher: false,
  }).filter((material) => effectiveAudience(material) === "aluno");
  const materialsBySession = groupBySession(visibleMaterials);
  const activitiesBySession = groupBySession(activities);
  return sessions
    .filter((session) => session.status === "ready")
    .sort((a, b) => a.order - b.order)
    .map((session) =>
      sanitizeForStudent({
        id: session.id,
        order: session.order,
        title: session.title,
        moduleTitle: session.moduleTitle ?? null,
        objectiveStudent: session.objectiveStudent,
        durationMinutes: session.durationMinutes,
        materials: (materialsBySession.get(session.id) ?? []).map((material) =>
          sanitizeForStudent({
            id: material.id,
            title: material.title,
            description: material.description,
            category: material.category,
            kind: material.kind,
            phase: phaseOf(material.phase),
            printInClass: material.printInClass,
            downloadable: material.downloadable,
            altText: material.altText,
            fileUrl: null,
            downloadPath:
              material.downloadable && material.fileUrl
                ? `/api/materials/${material.id}/download`
                : null,
          }),
        ),
        activities: (activitiesBySession.get(session.id) ?? []).map((activity) => ({
          id: activity.id,
          title: activity.title,
          description: activity.description,
          type: activity.type,
          phase: phaseOf(activity.phase),
          required: activity.required,
          graded: activity.graded,
          dueDate: activity.dueDate,
        })),
      }),
    );
}

export interface TrailLessonRow {
  id: number;
  moduleId: number;
  moduleTitle?: string | null;
  moduleOrder?: number | null;
  title: string;
  description: string | null;
  duration: number | null;
  order: number;
}

function activityLessonId(activity: TrailActivityRow): number | null {
  if (typeof activity.lessonId === "number" && activity.lessonId > 0) {
    return activity.lessonId;
  }
  const metadata = activity.metadata as { lessonId?: unknown } | null | undefined;
  const legacy = Number(metadata?.lessonId);
  return Number.isInteger(legacy) && legacy > 0 ? legacy : null;
}

/**
 * Projeção de reserva: curso sem sessão pronta da trilha (ex.: Gramática
 * A2, que vive em módulos + aulas) mostra as aulas reais, na ordem
 * módulo → aula, em vez de trilha vazia. Sintetiza sessões `ready` e
 * reaproveita `studentTrailProjection` inteira — mesma sanitização:
 * só material do aluno (gabarito fora), sem `fileUrl` crua, só
 * `downloadPath`. Material/atividade ligam à aula por `lessonId`
 * (atividade também pelo `metadata.lessonId` legado).
 */
export function lessonTrailProjection(
  lessons: readonly TrailLessonRow[],
  materials: readonly TrailMaterialRow[],
  activities: readonly TrailActivityRow[],
  actor: LayerActor = { isEnrolled: true },
) {
  const ordered = [...lessons].sort(
    (a, b) =>
      (a.moduleOrder ?? 0) - (b.moduleOrder ?? 0) ||
      a.moduleId - b.moduleId ||
      a.order - b.order ||
      a.id - b.id,
  );
  const lessonIds = new Set(ordered.map((lesson) => lesson.id));
  const sessions: TrailSessionRow[] = ordered.map((lesson, index) => ({
    id: lesson.id,
    courseId: 0,
    moduleId: lesson.moduleId,
    lessonId: lesson.id,
    order: index + 1,
    title: lesson.title,
    moduleTitle: lesson.moduleTitle ?? null,
    objectiveStudent: lesson.description,
    objectiveTeacher: null,
    content: null,
    assessment: null,
    scriptSteps: null,
    planB: null,
    durationMinutes: lesson.duration,
    status: "ready",
    version: 1,
  }));
  const lessonMaterials = materials
    .filter((material) => material.lessonId != null && lessonIds.has(material.lessonId))
    .map((material) => ({ ...material, sessionId: material.lessonId ?? null }));
  const lessonActivities = activities
    .map((activity) => ({ activity, lessonId: activityLessonId(activity) }))
    .filter(({ lessonId }) => lessonId !== null && lessonIds.has(lessonId))
    .map(({ activity, lessonId }) => ({ ...activity, sessionId: lessonId }));
  return studentTrailProjection(sessions, lessonMaterials, lessonActivities, actor);
}

/**
 * Trilha do aluno com reserva: sessão pronta manda; sem nenhuma, caem
 * as aulas reais; sem sessão nem aula, trilha vazia de verdade.
 */
export function studentTrailProjectionWithLessons(
  sessions: readonly TrailSessionRow[],
  lessons: readonly TrailLessonRow[],
  materials: readonly TrailMaterialRow[],
  activities: readonly TrailActivityRow[],
  actor: LayerActor = { isEnrolled: true },
): {
  source: "sessions" | "lessons" | "empty";
  sessions: ReturnType<typeof studentTrailProjection>;
} {
  const fromSessions = studentTrailProjection(sessions, materials, activities, actor);
  if (fromSessions.length > 0) return { source: "sessions", sessions: fromSessions };
  if (lessons.length > 0) {
    return { source: "lessons", sessions: lessonTrailProjection(lessons, materials, activities, actor) };
  }
  return { source: "empty", sessions: [] };
}

/** Reordenação válida: mesmos ids, sem repetição, todos da trilha. */
export function validateReorder(
  currentIds: readonly number[],
  orderedIds: unknown,
): number[] | null {
  if (!Array.isArray(orderedIds)) return null;
  const ids = orderedIds.map((value) => Number(value));
  if (ids.length !== currentIds.length) return null;
  if (new Set(ids).size !== ids.length) return null;
  const current = new Set(currentIds);
  return ids.every((id) => Number.isInteger(id) && current.has(id)) ? ids : null;
}

/**
 * Servidor da trilha aula a aula (Fase 2, 23/12/2026).
 *
 * GATE DA MIGRAÇÃO 0094: as colunas/tabela novas só existem depois que
 * `drizzle/migrations/0094_cursos_finalidade_camadas.sql` rodar no Neon.
 * As rotas da trilha conferem o gate por SQL cru ANTES de qualquer
 * consulta Drizzle em courses/materials/activities (que selecionaria as
 * colunas novas) e respondem 503 com código próprio se a migração ainda
 * não foi aplicada — nunca 500 genérico, nunca dado parcial.
 *
 * Isto NÃO torna o branch publicável antes da migração: o restante do
 * site já seleciona courses/materials inteiros via Drizzle. A ordem de
 * publicação continua sendo migração primeiro, código depois (ver
 * RELATORIO da frente). O gate aqui é defesa em profundidade e prova
 * técnica de que a migração entrou.
 */

import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { activities, courseSessions, courses, lessons, materials, modules } from "@/drizzle/schema";
import { and, asc, eq, isNull } from "drizzle-orm";
import { canManageCourse, requireApprovedUser, type AdminAuthSession } from "@/lib/admin-auth";
import { hasCourseContentAccess } from "@/lib/course-access";
import { isAdminRole } from "@/lib/role-capabilities";
import type {
  TrailActivityRow,
  TrailLessonRow,
  TrailMaterialRow,
  TrailSessionRow,
} from "@/lib/course-trail";

export const MIGRATION_0094_GATE_CODE = "MIGRATION_0094_PENDING";
export const MIGRATION_0094_GATE_MESSAGE =
  "A trilha aula a aula ainda não foi liberada neste ambiente (migração 0094 pendente). Nenhum dado foi alterado.";

let gateCache: { ok: boolean; at: number } | null = null;
const GATE_CACHE_MS = 60_000;

/** True somente se tabela e colunas da 0094 existem de fato no banco. */
export async function isMigration0094Applied(force = false): Promise<boolean> {
  if (!force && gateCache && Date.now() - gateCache.at < GATE_CACHE_MS) {
    return gateCache.ok;
  }
  try {
    const rows = await db.execute(sql`
      SELECT count(*)::int AS present
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND (
          (table_name = 'courses' AND column_name IN ('purpose', 'esp_area', 'target_outcome', 'syllabus'))
          OR (table_name = 'course_sessions' AND column_name IN ('id', 'courseId', 'objective_teacher', 'script_steps'))
          OR (table_name = 'materials' AND column_name IN ('sessionId', 'audience', 'kind'))
          OR (table_name = 'activities' AND column_name IN ('sessionId', 'phase', 'required', 'graded'))
          OR (table_name = 'class_sessions' AND column_name = 'planned_session_id')
        )
    `);
    const present = Number((rows as unknown as Array<{ present: number }>)[0]?.present ?? 0);
    const ok = present >= 16;
    gateCache = { ok, at: Date.now() };
    return ok;
  } catch {
    gateCache = { ok: false, at: Date.now() };
    return false;
  }
}

export interface TrailCourseSummary {
  id: number;
  title: string;
  level: string;
  purpose: string | null;
  espArea: string | null;
  targetOutcome: string | null;
  syllabus: unknown;
  courseType: number | null;
  syncModality: string | null;
  isFree: boolean | null;
  price: string | null;
  deletedAt: Date | null;
}

export async function loadTrailCourse(courseId: number): Promise<TrailCourseSummary | null> {
  const [course] = await db
    .select({
      id: courses.id,
      title: courses.title,
      level: courses.level,
      purpose: courses.purpose,
      espArea: courses.espArea,
      targetOutcome: courses.targetOutcome,
      syllabus: courses.syllabus,
      courseType: courses.courseType,
      syncModality: courses.syncModality,
      isFree: courses.isFree,
      price: courses.price,
      deletedAt: courses.deletedAt,
    })
    .from(courses)
    .where(and(eq(courses.id, courseId), isNull(courses.deletedAt)))
    .limit(1);
  return course ?? null;
}

export async function loadTrailRows(courseId: number): Promise<{
  sessions: TrailSessionRow[];
  materials: TrailMaterialRow[];
  activities: TrailActivityRow[];
  modules: Array<{ id: number; title: string; order: number }>;
  lessons: TrailLessonRow[];
}> {
  const [sessions, materialRows, activityRows, moduleRows, lessonRows] = await Promise.all([
    db
      .select()
      .from(courseSessions)
      .where(and(eq(courseSessions.courseId, courseId), isNull(courseSessions.deletedAt)))
      .orderBy(asc(courseSessions.order), asc(courseSessions.id)),
    db
      .select({
        id: materials.id,
        title: materials.title,
        description: materials.description,
        category: materials.category,
        level: materials.level,
        fileUrl: materials.fileUrl,
        sessionId: materials.sessionId,
        lessonId: materials.lessonId,
        phase: materials.phase,
        audience: materials.audience,
        kind: materials.kind,
        version: materials.version,
        printInClass: materials.printInClass,
        downloadable: materials.downloadable,
        altText: materials.altText,
      })
      .from(materials)
      .where(and(eq(materials.courseId, courseId), isNull(materials.deletedAt)))
      .orderBy(asc(materials.title), asc(materials.id)),
    db
      .select({
        id: activities.id,
        title: activities.title,
        description: activities.description,
        type: activities.type,
        dueDate: activities.dueDate,
        sessionId: activities.sessionId,
        phase: activities.phase,
        required: activities.required,
        graded: activities.graded,
        lessonId: activities.lessonId,
        metadata: activities.metadata,
      })
      .from(activities)
      .where(eq(activities.courseId, courseId))
      .orderBy(asc(activities.id)),
    db
      .select({ id: modules.id, title: modules.title, order: modules.order })
      .from(modules)
      .where(eq(modules.courseId, courseId))
      .orderBy(asc(modules.order), asc(modules.id)),
    // Aulas reais do curso (reserva da trilha): join com módulos DESTE
    // curso — módulo na lixeira tem courseId negativo e não casa com o
    // courseId positivo, então aula descartável não entra na reserva.
    db
      .select({
        id: lessons.id,
        moduleId: lessons.moduleId,
        moduleTitle: modules.title,
        moduleOrder: modules.order,
        title: lessons.title,
        description: lessons.description,
        duration: lessons.duration,
        order: lessons.order,
      })
      .from(lessons)
      .innerJoin(modules, eq(lessons.moduleId, modules.id))
      .where(eq(modules.courseId, courseId))
      .orderBy(asc(modules.order), asc(modules.id), asc(lessons.order), asc(lessons.id)),
  ]);
  return {
    sessions: sessions as TrailSessionRow[],
    materials: materialRows,
    activities: activityRows,
    modules: moduleRows,
    lessons: lessonRows,
  };
}

export type TrailActor =
  | { kind: "teacher"; session: AdminAuthSession; userId: number; role: string }
  | { kind: "student"; session: AdminAuthSession; userId: number; role: string };

/**
 * Resolve quem está pedindo a trilha, fail-closed:
 * - professor dono/atribuído (canManageCourse) ou admin/superadmin → teacher
 * - aluno aprovado com acesso ao conteúdo do curso → student
 * - qualquer outro → null (403 na rota)
 * Pressupõe gate 0094 já conferido pela rota.
 */
export async function resolveTrailActor(
  course: TrailCourseSummary,
): Promise<TrailActor | null> {
  const auth = await requireApprovedUser();
  if (!auth) return null;
  const { session, user } = auth;
  if (isAdminRole(user.role) || user.role === "professor") {
    if (await canManageCourse(session, course.id)) {
      return { kind: "teacher", session, userId: user.id, role: user.role };
    }
    // Professor sem vínculo com ESTE curso não vira aluno dele por tabela:
    // só entra se tiver acesso de conteúdo como qualquer matriculado.
  }
  const canStudy = await hasCourseContentAccess(user, course);
  if (canStudy) return { kind: "student", session, userId: user.id, role: user.role };
  return null;
}

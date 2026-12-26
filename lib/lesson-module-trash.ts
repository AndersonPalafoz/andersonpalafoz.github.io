import { and, count, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  activities,
  adminAuditLogs,
  courseSessions,
  courses,
  enrollments,
  lessonNotes,
  lessonProgress,
  lessons,
  materials,
  modules,
  userActivityProgress,
} from "@/drizzle/schema";

/**
 * Lixeira de aulas/módulos sem migração nova.
 *
 * `modules.courseId` e `lessons.moduleId` não têm FK no schema atual.
 * Módulo na lixeira usa courseId negativo do curso de origem: todas as
 * leituras ativas buscam courseId positivo, então ele some do aluno,
 * do catálogo e dos contadores sem apagar progresso. Aula na lixeira
 * vai para um módulo-contêiner também com courseId negativo, marcado
 * na descrição com o módulo de origem para restaurar no lugar certo.
 * Exclusão definitiva só a partir da lixeira e com guardas abaixo.
 */
export const LESSON_TRASH_MARKER = "[[lixeira-aulas:origem=";

export function trashCourseId(courseId: number) {
  return -Math.abs(courseId);
}
export function isLessonTrashContainer(moduleRow: { courseId: number; description?: string | null }) {
  return moduleRow.courseId < 0 && Boolean(moduleRow.description?.startsWith(LESSON_TRASH_MARKER));
}
export function lessonTrashOriginModuleId(description?: string | null) {
  const match = description?.match(/^\[\[lixeira-aulas:origem=(\d+)\]\]/);
  return match ? Number(match[1]) : null;
}

export interface LessonModuleImpact {
  lessons: number;
  progress: number;
  notes: number;
  activities: number;
  activityProgress: number;
  materials: number;
  sessions: number;
  activeEnrollments: number;
  completedEnrollments: number;
  confirmTotal: number;
  blockingTotal: number;
}

export async function getLessonModuleImpact(courseId: number, lessonIds: number[]): Promise<LessonModuleImpact> {
  const ids = [...new Set(lessonIds.filter((id) => Number.isInteger(id) && id > 0))];
  const zero = { lessons: ids.length, progress: 0, notes: 0, activities: 0, activityProgress: 0, materials: 0, sessions: 0, activeEnrollments: 0, completedEnrollments: 0, confirmTotal: 0, blockingTotal: 0 };
  const enrollmentRows = await db.select({ status: enrollments.status, total: count() }).from(enrollments)
    .where(and(eq(enrollments.courseId, courseId), inArray(enrollments.status, ["active", "completed"])))
    .groupBy(enrollments.status);
  zero.activeEnrollments = enrollmentRows.find((r) => r.status === "active")?.total ?? 0;
  zero.completedEnrollments = enrollmentRows.find((r) => r.status === "completed")?.total ?? 0;
  if (!ids.length) {
    zero.confirmTotal = zero.activeEnrollments + zero.completedEnrollments;
    return zero;
  }
  const activityRows = await db.select({ id: activities.id }).from(activities).where(inArray(activities.lessonId, ids));
  const activityIds = activityRows.map((r) => r.id);
  const [progressRows, noteRows, materialRows, sessionRows, activityProgressRows] = await Promise.all([
    db.select({ total: count() }).from(lessonProgress).where(inArray(lessonProgress.lessonId, ids)),
    db.select({ total: count() }).from(lessonNotes).where(inArray(lessonNotes.lessonId, ids)),
    db.select({ total: count() }).from(materials).where(inArray(materials.lessonId, ids)),
    db.select({ total: count() }).from(courseSessions).where(inArray(courseSessions.lessonId, ids)),
    activityIds.length
      ? db.select({ total: count() }).from(userActivityProgress).where(inArray(userActivityProgress.activityId, activityIds))
      : Promise.resolve([{ total: 0 }]),
  ]);
  zero.progress = progressRows[0]?.total ?? 0;
  zero.notes = noteRows[0]?.total ?? 0;
  zero.activities = activityIds.length;
  zero.activityProgress = activityProgressRows[0]?.total ?? 0;
  zero.materials = materialRows[0]?.total ?? 0;
  zero.sessions = sessionRows[0]?.total ?? 0;
  zero.blockingTotal = zero.progress + zero.notes + zero.activityProgress;
  zero.confirmTotal = zero.blockingTotal + zero.activeEnrollments + zero.completedEnrollments;
  return zero;
}

export function describeLessonModuleImpact(impact: LessonModuleImpact) {
  const parts: string[] = [];
  if (impact.lessons) parts.push(`${impact.lessons} aula(s)`);
  if (impact.progress) parts.push(`${impact.progress} registro(s) de progresso`);
  if (impact.notes) parts.push(`${impact.notes} anotação(ões) de aluno`);
  if (impact.activityProgress) parts.push(`${impact.activityProgress} resposta(s) em atividades`);
  if (impact.activities) parts.push(`${impact.activities} atividade(s) vinculada(s)`);
  if (impact.materials) parts.push(`${impact.materials} material(is) vinculado(s)`);
  if (impact.sessions) parts.push(`${impact.sessions} sessão(ões) da trilha`);
  if (impact.activeEnrollments) parts.push(`${impact.activeEnrollments} matrícula(s) ativa(s) no curso`);
  if (impact.completedEnrollments) parts.push(`${impact.completedEnrollments} matrícula(s) concluída(s) no curso`);
  return parts.join(", ") || "nenhum vínculo";
}

export async function syncCourseModuleCount(courseId: number) {
  const rows = await db.select({ total: count() }).from(modules).where(eq(modules.courseId, courseId));
  const total = rows[0]?.total ?? 0;
  await db.update(courses).set({ modules: total, updatedAt: new Date() }).where(eq(courses.id, courseId));
  return total;
}

export async function auditTrash(adminEmail: string | null | undefined, action: string, targetName: string, details: string) {
  await db.insert(adminAuditLogs).values({
    adminEmail: adminEmail || "admin",
    action,
    targetName,
    details,
  }).catch(() => undefined);
}

/** Apaga definitivamente aulas já na lixeira. Chamador valida guardas. */
export async function permanentlyDeleteLessons(lessonIds: number[]) {
  if (!lessonIds.length) return;
  await db.transaction(async (tx) => {
    const activityRows = await tx.select({ id: activities.id }).from(activities).where(inArray(activities.lessonId, lessonIds));
    if (activityRows.length) {
      await tx.delete(activities).where(inArray(activities.id, activityRows.map((r) => r.id)));
    }
    // Material e sessão sobrevivem desvinculados; progresso/anotação
    // bloqueiam antes, nunca são apagados aqui.
    await tx.update(materials).set({ lessonId: null, updatedAt: new Date() }).where(inArray(materials.lessonId, lessonIds));
    await tx.update(courseSessions).set({ lessonId: null, updatedAt: new Date() }).where(inArray(courseSessions.lessonId, lessonIds));
    await tx.delete(lessons).where(inArray(lessons.id, lessonIds));
  });
}

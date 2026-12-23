import { db } from "@/lib/db";
import { activities, certificates, courseOffers, courseOfferTeacherAssignments, courses, materials, speakingAttempts, userActivityProgress, users, enrollments } from "@/drizzle/schema";
import { and, desc, eq, inArray, isNull, isNotNull } from "drizzle-orm";
import { buildTeacherPendencias } from "@/lib/teacher-pendencias";
import { groupByCourseContext } from "@/lib/course-contexts";
import { explicitContextId, loadContextAssignments } from "@/lib/course-context-server";
import { isLearnerVisibleCourse } from "@/lib/course-visibility";

type TeacherUser = typeof users.$inferSelect;
type CourseRow = typeof courses.$inferSelect;

async function getTeacherUser(userEmail?: string) {
  return userEmail ? (await db.query.users.findFirst({ where: eq(users.email, userEmail) })) ?? null : null;
}

/**
 * Vínculo explícito professor↔curso via ofertas (dono ou atribuído),
 * igual a canManageCourse em lib/admin-auth.ts. Comparar pelo nome do
 * instrutor permitia assumir curso mudando o próprio nome.
 * Retorna null para admin/super-admin (vê tudo) e o conjunto de cursos
 * do professor (vazio = nenhum, fail closed).
 */
async function teacherCourseIds(teacher: TeacherUser | null): Promise<Set<number> | null> {
  if (!teacher || teacher.role !== "professor") return null;
  const [owned, assignments] = await Promise.all([
    db.query.courseOffers.findMany({ where: and(eq(courseOffers.ownerTeacherId, teacher.id), isNull(courseOffers.deletedAt)), columns: { id: true, courseId: true } }),
    db.query.courseOfferTeacherAssignments.findMany({ where: eq(courseOfferTeacherAssignments.teacherId, teacher.id), columns: { offerId: true } }),
  ]);
  const ids = new Set(owned.map((o) => o.courseId));
  const assignedOfferIds = assignments.map((a) => a.offerId).filter((id) => !owned.some((o) => o.id === id));
  if (assignedOfferIds.length > 0) {
    const assigned = await db.query.courseOffers.findMany({ where: and(inArray(courseOffers.id, assignedOfferIds), isNull(courseOffers.deletedAt)), columns: { courseId: true } });
    assigned.forEach((o) => ids.add(o.courseId));
  }
  return ids;
}

function courseBelongsToTeacher(course: CourseRow, allowed: Set<number> | null) {
  if (!isLearnerVisibleCourse(course)) return false;
  return allowed === null || allowed.has(course.id);
}

/**
 * Colunas de material que o painel do professor realmente exibe/usa.
 * Consulta enxuta de propósito: a relação completa pede também
 * price/stripeProductId/stripePriceId (migração de preço de materiais),
 * e sem essas colunas no banco a página inteira caía no erro
 * "Não foi possível carregar o conteúdo" (22/12/2026).
 */
const teacherMaterialColumns = {
  id: true,
  title: true,
  category: true,
  level: true,
  fileUrl: true,
  downloads: true,
  courseId: true,
  instructorId: true,
  updatedAt: true,
} as const;

/**
 * Material visível ao professor: só o dele (`instructorId` próprio) ou o
 * de curso vinculado por oferta. Material sem dono e sem curso não é de
 * todos os professores (fail closed, igual a canManageMaterial).
 */
function materialBelongsToTeacher(
  material: { instructorId: number | null; courseId: number | null },
  teacherId: number,
  courseIds: Set<number>,
) {
  return material.instructorId === teacherId || (material.courseId !== null && courseIds.has(material.courseId));
}

export async function getTeacherDashboardData(userEmail?: string) {
  const teacher = await getTeacherUser(userEmail);
  const allowed = await teacherCourseIds(teacher);
  const [allCourses, allMaterials, allActivities, activeStudents, allEnrollments] = await Promise.all([
    db.query.courses.findMany({ where: isNull(courses.deletedAt), orderBy: desc(courses.updatedAt) }),
    db.query.materials.findMany({ columns: teacherMaterialColumns, where: isNull(materials.deletedAt), orderBy: desc(materials.updatedAt) }),
    db.query.activities.findMany({ with: { course: true }, orderBy: desc(activities.createdAt) }),
    db.query.users.findMany({ where: and(eq(users.role, "user"), eq(users.approvalStatus, "approved"), isNull(users.deletedAt)), orderBy: desc(users.lastSignedIn) }),
    db.query.enrollments.findMany(),
  ]);

  const visibleCourses = allCourses.filter((course) => courseBelongsToTeacher(course, allowed));
  const courseIds = new Set(visibleCourses.map((course) => course.id));
  const visibleMaterials = teacher?.role === "professor" ? allMaterials.filter((material) => materialBelongsToTeacher(material, teacher.id, courseIds)) : allMaterials;
  const visibleActivities = teacher?.role === "professor" ? allActivities.filter((activity) => courseIds.has(activity.courseId)) : allActivities;
  const visibleEnrollments = teacher?.role === "professor" ? allEnrollments.filter((enrollment) => courseIds.has(enrollment.courseId)) : allEnrollments;
  const visibleStudentIds = new Set(visibleEnrollments.map((enrollment) => enrollment.userId));
  const visibleStudents = teacher?.role === "professor" ? activeStudents.filter((student) => visibleStudentIds.has(student.id)) : activeStudents;

  return {
    stats: { totalCourses: visibleCourses.length, totalStudents: visibleStudents.length, totalMaterials: visibleMaterials.length, totalActivities: visibleActivities.length, totalEnrollments: visibleEnrollments.length },
    recentCourses: visibleCourses.slice(0, 5),
    recentMaterials: visibleMaterials.slice(0, 5),
    recentActivities: visibleActivities.slice(0, 5),
    recentStudents: visibleStudents.slice(0, 5),
  };
}

export async function getTeacherCourses(userEmail?: string) {
  const teacher = await getTeacherUser(userEmail);
  const allowed = await teacherCourseIds(teacher);
  const rows = await db.query.courses.findMany({ where: isNull(courses.deletedAt), orderBy: desc(courses.updatedAt) });
  return rows.filter((course) => courseBelongsToTeacher(course, allowed));
}

export async function getTeacherStudents(userEmail?: string) {
  const teacher = await getTeacherUser(userEmail);
  const allowed = await teacherCourseIds(teacher);
  const rows = await db.query.users.findMany({ where: and(eq(users.role, "user"), isNull(users.deletedAt)), orderBy: desc(users.lastSignedIn) });
  if (teacher?.role !== "professor") return rows;
  const visibleCourses = (await db.query.courses.findMany({ where: isNull(courses.deletedAt) })).filter((course) => courseBelongsToTeacher(course, allowed));
  const visibleCourseIds = visibleCourses.map((course) => course.id);
  if (visibleCourseIds.length === 0) return [];
  const teacherEnrollments = await db.query.enrollments.findMany({ where: inArray(enrollments.courseId, visibleCourseIds) });
  const studentIds = new Set(teacherEnrollments.map((enrollment) => enrollment.userId));
  return rows.filter((student) => studentIds.has(student.id));
}

export async function getTeacherMaterials(userEmail?: string) {
  const teacher = await getTeacherUser(userEmail);
  const allowed = await teacherCourseIds(teacher);
  const rows = await db.query.materials.findMany({ columns: teacherMaterialColumns, where: isNull(materials.deletedAt), orderBy: desc(materials.updatedAt) });
  if (teacher?.role !== "professor") return rows;
  const visibleCourses = (await db.query.courses.findMany({ where: isNull(courses.deletedAt) })).filter((course) => courseBelongsToTeacher(course, allowed));
  const visibleCourseIds = new Set(visibleCourses.map((course) => course.id));
  return rows.filter((material) => materialBelongsToTeacher(material, teacher.id, visibleCourseIds));
}

export async function getTeacherActivities(userEmail?: string) {
  const teacher = await getTeacherUser(userEmail);
  const allowed = await teacherCourseIds(teacher);
  const rows = await db.query.activities.findMany({ with: { course: true }, orderBy: desc(activities.createdAt) });
  if (teacher?.role !== "professor") return rows;
  const visibleCourses = (await db.query.courses.findMany({ where: isNull(courses.deletedAt) })).filter((course) => courseBelongsToTeacher(course, allowed));
  const visibleCourseIds = new Set(visibleCourses.map((course) => course.id));
  return rows.filter((activity) => visibleCourseIds.has(activity.courseId));
}

export type TeacherDashboardData = Awaited<ReturnType<typeof getTeacherDashboardData>>;

/**
 * Pendências que exigem ação do professor, contadas no banco e já
 * filtradas pelo vínculo explícito (admin vê tudo). Sem nota falsa:
 * speaking/tarefa só sai da fila com feedback do professor.
 */
export async function getTeacherPendencias(userEmail?: string) {
  const teacher = await getTeacherUser(userEmail);
  const allowed = await teacherCourseIds(teacher);
  const [pendingUsers, speaking, taskProgress, completedEnrollments, issuedCertificates, teacherActivities] = await Promise.all([
    db.query.users.findMany({ where: and(eq(users.role, "user"), eq(users.approvalStatus, "pending"), isNull(users.deletedAt)), columns: { id: true } }),
    db.query.speakingAttempts.findMany({ where: isNull(speakingAttempts.teacherFeedback), columns: { id: true, activityId: true } }),
    db.query.userActivityProgress.findMany({ where: and(isNotNull(userActivityProgress.submittedAt), isNull(userActivityProgress.teacherFeedback)), columns: { id: true, activityId: true } }),
    db.query.enrollments.findMany({ where: isNotNull(enrollments.completedAt), columns: { userId: true, courseId: true } }),
    db.query.certificates.findMany({ columns: { userId: true, courseId: true } }),
    db.query.activities.findMany({ columns: { id: true, courseId: true } }),
  ]);
  const activityCourse = new Map(teacherActivities.map((a) => [a.id, a.courseId]));
  const inScope = (courseId: number | undefined) => allowed === null || (courseId !== undefined && allowed.has(courseId));
  const issued = new Set(issuedCertificates.map((c) => `${c.userId}:${c.courseId}`));
  return buildTeacherPendencias({
    pendingStudentRequests: teacher?.role === "professor" ? 0 : pendingUsers.length,
    speakingAwaitingFeedback: speaking.filter((s) => inScope(activityCourse.get(s.activityId))).length,
    tasksAwaitingFeedback: taskProgress.filter((t) => inScope(activityCourse.get(t.activityId))).length,
    certificatesAwaitingIssue: completedEnrollments.filter((e) => inScope(e.courseId) && !issued.has(`${e.userId}:${e.courseId}`)).length,
  });
}

/** Ofertas do professor agrupadas por contexto de curso (todos os tipos). */
export async function getTeacherCourseContexts(userEmail?: string) {
  const teacher = await getTeacherUser(userEmail);
  const allowed = await teacherCourseIds(teacher);
  const [offers, allCourses] = await Promise.all([
    db.query.courseOffers.findMany({ where: isNull(courseOffers.deletedAt), orderBy: desc(courseOffers.updatedAt) }),
    db.query.courses.findMany({ where: isNull(courses.deletedAt), columns: { id: true, title: true, category: true } }),
  ]);
  const courseById = new Map(allCourses.map((c) => [c.id, c]));
  const contextAssignments = await loadContextAssignments();
  const visible = offers.filter((offer) => allowed === null || allowed.has(offer.courseId));
  return groupByCourseContext(visible, (offer) => ({
    explicitContextId: explicitContextId(contextAssignments, ["offer", offer.id], ["course", offer.courseId]),
    institution: offer.institution,
    offerName: offer.offerName,
    courseTitle: courseById.get(offer.courseId)?.title,
    category: courseById.get(offer.courseId)?.category,
    modality: offer.modality,
  })).map((group) => ({
    context: group.context,
    offers: group.items.map((offer) => ({
      id: offer.id,
      offerName: offer.offerName,
      institution: offer.institution,
      academicTerm: offer.academicTerm,
      classDays: offer.classDays,
      classTime: offer.classTime,
      status: offer.status,
    })),
  }));
}

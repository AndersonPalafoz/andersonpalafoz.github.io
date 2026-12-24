import { db } from "@/lib/db";
import { activities, certificates, courseOffers, courseOfferTeacherAssignments, courses, materials, speakingAttempts, userActivityProgress, users, enrollments } from "@/drizzle/schema";
import { and, desc, eq, inArray, isNull, isNotNull } from "drizzle-orm";
import { buildTeacherPendencias } from "@/lib/teacher-pendencias";
import { groupByCourseContext } from "@/lib/course-contexts";
import { explicitContextId, loadContextAssignments } from "@/lib/course-context-server";
import { isLearnerVisibleCourse } from "@/lib/course-visibility";
import { isAdminRole } from "@/lib/role-capabilities";

type TeacherUser = typeof users.$inferSelect;
type CourseRow = typeof courses.$inferSelect;

async function getTeacherUser(userEmail?: string) {
  const email = userEmail?.trim().toLowerCase();
  return email ? (await db.query.users.findFirst({ where: eq(users.email, email) })) ?? null : null;
}

/**
 * Conta utilizável no painel docente: existe, não está excluída, foi
 * APROVADA e já trocou a senha temporária — mesmo critério de
 * requireTeacherOrAdmin (lib/admin-auth.ts). Pendente/recusado/excluído
 * não enxerga nada, qualquer que seja o papel gravado (fail closed).
 */
type ApprovedTeacher = TeacherUser & { approvalStatus: "approved" };

function isApprovedTeacherAccount(teacher: TeacherUser | null): teacher is ApprovedTeacher {
  return Boolean(teacher && !teacher.deletedAt && teacher.approvalStatus === "approved" && !teacher.mustChangePassword);
}

function isApprovedAdmin(teacher: TeacherUser | null): teacher is ApprovedTeacher {
  return isApprovedTeacherAccount(teacher) && isAdminRole(teacher.role);
}

function isApprovedProfessor(teacher: TeacherUser | null): teacher is ApprovedTeacher {
  return isApprovedTeacherAccount(teacher) && teacher.role === "professor";
}

/**
 * Vínculo explícito professor↔curso via ofertas (dono ou atribuído),
 * igual a canManageCourse em lib/admin-auth.ts. Comparar pelo nome do
 * instrutor permitia assumir curso mudando o próprio nome.
 * Retorna null SOMENTE para admin/super-admin aprovado (vê tudo).
 * Professor aprovado recebe o conjunto vinculado (vazio = nenhum);
 * qualquer outro caso — sem usuário, aluno, pendente, recusado,
 * excluído, senha temporária — recebe conjunto VAZIO (fail closed).
 * Antes, `null` também era o retorno desses casos e a listagem SSR
 * tratava null como "vê todos os cursos".
 */
async function teacherCourseIds(teacher: TeacherUser | null): Promise<Set<number> | null> {
  if (isApprovedAdmin(teacher)) return null;
  if (!isApprovedProfessor(teacher)) return new Set();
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
  const visibleMaterials = isApprovedAdmin(teacher) ? allMaterials : isApprovedProfessor(teacher) ? allMaterials.filter((material) => materialBelongsToTeacher(material, teacher.id, courseIds)) : [];
  const visibleActivities = isApprovedAdmin(teacher) ? allActivities : isApprovedProfessor(teacher) ? allActivities.filter((activity) => courseIds.has(activity.courseId)) : [];
  const visibleEnrollments = isApprovedAdmin(teacher) ? allEnrollments : isApprovedProfessor(teacher) ? allEnrollments.filter((enrollment) => courseIds.has(enrollment.courseId)) : [];
  const visibleStudentIds = new Set(visibleEnrollments.map((enrollment) => enrollment.userId));
  const visibleStudents = isApprovedAdmin(teacher) ? activeStudents : isApprovedProfessor(teacher) ? activeStudents.filter((student) => visibleStudentIds.has(student.id)) : [];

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
  if (isApprovedAdmin(teacher)) return rows;
  if (!isApprovedProfessor(teacher)) return [];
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
  if (isApprovedAdmin(teacher)) return rows;
  if (!isApprovedProfessor(teacher)) return [];
  const visibleCourses = (await db.query.courses.findMany({ where: isNull(courses.deletedAt) })).filter((course) => courseBelongsToTeacher(course, allowed));
  const visibleCourseIds = new Set(visibleCourses.map((course) => course.id));
  return rows.filter((material) => materialBelongsToTeacher(material, teacher.id, visibleCourseIds));
}

export async function getTeacherActivities(userEmail?: string) {
  const teacher = await getTeacherUser(userEmail);
  const allowed = await teacherCourseIds(teacher);
  const rows = await db.query.activities.findMany({ with: { course: true }, orderBy: desc(activities.createdAt) });
  if (isApprovedAdmin(teacher)) return rows;
  if (!isApprovedProfessor(teacher)) return [];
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
    pendingStudentRequests: isApprovedAdmin(teacher) ? pendingUsers.length : 0,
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

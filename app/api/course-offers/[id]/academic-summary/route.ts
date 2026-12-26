import { NextResponse } from "next/server";
import { and, asc, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { canManageCourseOffer, type AdminAuthSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { activities, attendances, classSessions, courseOfferStudents, courseOffers, progress, userActivityProgress } from "@/drizzle/schema";
import { attendanceRuleLabel, countAttendanceStatuses } from "@/lib/attendance-rule";
import { getExcusedAttendancePolicies } from "@/lib/attendance-policy-server";
import { decodeAttendanceFromStorage } from "@/lib/attendance-storage";
import { activityVisibleToStudent } from "@/lib/task-metadata";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const offerId = Number((await params).id);
  if (!Number.isInteger(offerId) || !await canManageCourseOffer(session as AdminAuthSession, offerId)) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const offer = await db.query.courseOffers.findFirst({ where: eq(courseOffers.id, offerId) });
  if (!offer) return NextResponse.json({ error: "Turma não encontrada." }, { status: 404 });
  const students = await db.select({ id: courseOfferStudents.id, userId: courseOfferStudents.userId }).from(courseOfferStudents).where(and(eq(courseOfferStudents.offerId, offerId), isNotNull(courseOfferStudents.userId), ne(courseOfferStudents.status, "cancelled")));
  const studentIds = students.flatMap((student) => student.userId == null ? [] : [student.userId]);
  const [sessions, activityRows] = await Promise.all([
    db.select().from(classSessions).where(eq(classSessions.offerId, offerId)).orderBy(asc(classSessions.scheduledAt)),
    db.select({ id: activities.id, title: activities.title, description: activities.description, dueDate: activities.dueDate, metadata: activities.metadata }).from(activities).where(eq(activities.offerId, offerId)).orderBy(asc(activities.dueDate)),
  ]);
  const sessionIds = sessions.map((item) => item.id);
  const [attendanceRows, progressRows, activityProgressRows] = await Promise.all([
    sessionIds.length ? db.select().from(attendances).where(inArray(attendances.sessionId, sessionIds)) : Promise.resolve([]),
    studentIds.length ? db.select().from(progress).where(and(eq(progress.courseId, offer.courseId), inArray(progress.userId, studentIds))) : Promise.resolve([]),
    activityRows.length && studentIds.length ? db.select().from(userActivityProgress).where(and(inArray(userActivityProgress.activityId, activityRows.map((item) => item.id)), inArray(userActivityProgress.userId, studentIds))) : Promise.resolve([]),
  ]);

  const decodedAttendances = attendanceRows.map((row) => decodeAttendanceFromStorage(row));
  const averageProgress = progressRows.length ? Math.round(progressRows.reduce((sum, row) => sum + (row.percentageCompleted ?? 0), 0) / progressRows.length) : 0;
  const [offerPolicies, coursePolicies] = await Promise.all([
    getExcusedAttendancePolicies("offer", [offerId]),
    getExcusedAttendancePolicies("course", [offer.courseId]),
  ]);
  const excusedPolicy = offerPolicies.get(offerId) ?? coursePolicies.get(offer.courseId);
  const attendanceRates = countAttendanceStatuses(decodedAttendances.map((row) => row.status), excusedPolicy);
  const attendanceRate = attendanceRates.attendancePercent ?? 0;
  const completedActivities = activityProgressRows.filter((row) => row.status === "completed").length;
  const studentMetrics = students.map((student) => {
    const studentProgress = progressRows.filter((row) => row.userId === student.userId);
    const visibleActivities = activityRows.filter((activity) => student.userId != null && activityVisibleToStudent(activity.metadata, student.userId));
    const visibleActivityIds = new Set(visibleActivities.map((activity) => activity.id));
    const studentActivities = activityProgressRows.filter((row) => row.userId === student.userId && visibleActivityIds.has(row.activityId));
    const progressPercent = studentProgress.length ? Math.round(studentProgress.reduce((sum, row) => sum + (row.percentageCompleted ?? 0), 0) / studentProgress.length) : null;
    const activityCompletionPercent = visibleActivities.length ? Math.round((studentActivities.filter((row) => row.status === "completed").length / visibleActivities.length) * 100) : null;
    // Média acadêmica é só de notas reais (score 0–100 normalizado p/ 0–10);
    // progresso e conclusão são métricas separadas, nunca somadas à média.
    const scores = studentActivities.flatMap((row) => typeof row.score === "number" && Number.isFinite(row.score) ? [Math.min(100, Math.max(0, row.score)) / 10] : []);
    const gradesAverage = scores.length ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10 : null;
    return { studentId: student.id, average: gradesAverage, gradesAverage, gradesCount: scores.length, progressPercent, activityCompletionPercent };
  });

  return NextResponse.json({ sessions, activities: activityRows, attendances: decodedAttendances, averageProgress, attendanceRate, absenceRate: attendanceRates.absencePercent, excusedPolicy: attendanceRates.excusedPolicy, excusedPolicyLabel: attendanceRuleLabel(attendanceRates.excusedPolicy), completedActivities, totalActivities: activityRows.length, passingAverage: Number(offer.passingAverage ?? 6), studentMetrics });
}

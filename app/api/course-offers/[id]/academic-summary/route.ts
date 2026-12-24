import { NextResponse } from "next/server";
import { and, asc, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { canManageCourseOffer, type AdminAuthSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { activities, attendances, classSessions, courseOfferStudents, courseOffers, progress, userActivityProgress } from "@/drizzle/schema";
import { countAttendanceStatuses } from "@/lib/attendance-rule";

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
    db.select({ id: activities.id, title: activities.title, dueDate: activities.dueDate }).from(activities).where(eq(activities.offerId, offerId)).orderBy(asc(activities.dueDate)),
  ]);
  const sessionIds = sessions.map((item) => item.id);
  const [attendanceRows, progressRows, activityProgressRows] = await Promise.all([
    sessionIds.length ? db.select().from(attendances).where(inArray(attendances.sessionId, sessionIds)) : Promise.resolve([]),
    studentIds.length ? db.select().from(progress).where(and(eq(progress.courseId, offer.courseId), inArray(progress.userId, studentIds))) : Promise.resolve([]),
    activityRows.length && studentIds.length ? db.select().from(userActivityProgress).where(and(inArray(userActivityProgress.activityId, activityRows.map((item) => item.id)), inArray(userActivityProgress.userId, studentIds))) : Promise.resolve([]),
  ]);

  const averageProgress = progressRows.length ? Math.round(progressRows.reduce((sum, row) => sum + (row.percentageCompleted ?? 0), 0) / progressRows.length) : 0;
  const attendanceRate = countAttendanceStatuses(attendanceRows.map((row) => row.status)).attendancePercent ?? 0;
  const completedActivities = activityProgressRows.filter((row) => row.status === "completed").length;
  const studentMetrics = students.map((student) => {
    const studentProgress = progressRows.filter((row) => row.userId === student.userId);
    const studentActivities = activityProgressRows.filter((row) => row.userId === student.userId);
    const progressAverage = studentProgress.length ? Math.round(studentProgress.reduce((sum, row) => sum + (row.percentageCompleted ?? 0), 0) / studentProgress.length) : 0;
    const activityAverage = activityRows.length ? Math.round((studentActivities.filter((row) => row.status === "completed").length / activityRows.length) * 100) : 0;
    const average = studentProgress.length || studentActivities.length ? Math.round((progressAverage + activityAverage) / (studentProgress.length && activityRows.length ? 2 : 1)) : null;
    return { studentId: student.id, average };
  });

  return NextResponse.json({ sessions, activities: activityRows, attendances: attendanceRows, averageProgress, attendanceRate, completedActivities, totalActivities: activityRows.length, passingAverage: Number(offer.passingAverage ?? 6), studentMetrics });
}

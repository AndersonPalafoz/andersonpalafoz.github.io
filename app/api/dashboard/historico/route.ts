import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { asc, and, eq, inArray } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { activities, attendances, classSessions, courses, enrollments, userActivityProgress } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";
import { buildAcademicTimeline } from "@/lib/academic-analytics";
import { decodeAttendanceFromStorage } from "@/lib/attendance-storage";
import { getExcusedAttendancePolicies } from "@/lib/attendance-policy-server";
import { DEFAULT_EXCUSED_ATTENDANCE_POLICY } from "@/lib/attendance-rule";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const student = auth.user;

    const grades = await db.select({
      score: userActivityProgress.score,
      submittedAt: userActivityProgress.submittedAt,
      activityTitle: activities.title,
      courseTitle: courses.title,
    }).from(userActivityProgress)
      .innerJoin(activities, eq(userActivityProgress.activityId, activities.id))
      .innerJoin(courses, eq(activities.courseId, courses.id))
      .where(and(eq(userActivityProgress.userId, student.id)))
      .orderBy(asc(userActivityProgress.submittedAt));

    const attendanceRows = await db.select({
      status: attendances.status,
      notes: attendances.notes,
      recordedAt: attendances.recordedAt,
      sessionTitle: classSessions.title,
      offerId: classSessions.offerId,
      courseId: classSessions.courseId,
    }).from(attendances)
      .innerJoin(classSessions, eq(attendances.sessionId, classSessions.id))
      .where(eq(attendances.studentId, student.id))
      .orderBy(asc(attendances.recordedAt));

    const enrolledRows = await db.select({ courseId: enrollments.courseId }).from(enrollments).where(and(eq(enrollments.userId, student.id), inArray(enrollments.status, ["active", "completed", "paused"])));
    const enrolledCourseIds = Array.from(new Set(enrolledRows.map((row) => row.courseId)));

    const classGradeRows = enrolledCourseIds.length ? await db.select({ score: userActivityProgress.score, submittedAt: userActivityProgress.submittedAt }).from(userActivityProgress)
      .innerJoin(activities, eq(userActivityProgress.activityId, activities.id))
      .where(and(inArray(activities.courseId, enrolledCourseIds)))
      .orderBy(asc(userActivityProgress.submittedAt)) : [];
    const classAttendanceRows = enrolledCourseIds.length ? await db.select({ status: attendances.status, notes: attendances.notes, recordedAt: attendances.recordedAt, offerId: classSessions.offerId, courseId: classSessions.courseId }).from(attendances)
      .innerJoin(classSessions, eq(attendances.sessionId, classSessions.id))
      .where(inArray(classSessions.courseId, enrolledCourseIds))
      .orderBy(asc(classSessions.id)) : [];

    // Frequência pela regra única, com a política de cada turma/curso:
    // justificada neutra sai do denominador também no histórico.
    const [offerPolicies, coursePolicies] = await Promise.all([
      getExcusedAttendancePolicies("offer", [...attendanceRows, ...classAttendanceRows].map((row) => row.offerId)),
      getExcusedAttendancePolicies("course", [...attendanceRows, ...classAttendanceRows].map((row) => row.courseId)),
    ]);
    const withPolicy = (row: typeof attendanceRows[number]) => {
      const decoded = decodeAttendanceFromStorage(row);
      return {
        status: decoded.status,
        recordedAt: row.recordedAt,
        sessionTitle: row.sessionTitle,
        excusedPolicy: (row.offerId ? offerPolicies.get(row.offerId) : undefined)
          ?? (row.courseId ? coursePolicies.get(row.courseId) : undefined)
          ?? DEFAULT_EXCUSED_ATTENDANCE_POLICY,
      };
    };
    const attendance = attendanceRows.map(withPolicy);
    const timeline = buildAcademicTimeline(
      grades.map((grade) => ({ score: grade.score === null ? null : Number(grade.score), occurredAt: grade.submittedAt })),
      attendance.map((row) => ({ status: row.status, occurredAt: row.recordedAt, excusedPolicy: row.excusedPolicy })),
    );
    const classTimeline = buildAcademicTimeline(
      classGradeRows.map((grade) => ({ score: grade.score === null ? null : Number(grade.score), occurredAt: grade.submittedAt })),
      classAttendanceRows.map((row) => {
        const mapped = withPolicy(row as typeof attendanceRows[number]);
        return { status: mapped.status, occurredAt: mapped.recordedAt, excusedPolicy: mapped.excusedPolicy };
      }),
    );

    return NextResponse.json({
      timeline,
      classTimeline,
      grades: grades.map((grade) => ({ ...grade, score: grade.score === null ? null : Number(grade.score) })),
      attendance,
    });
  } catch (error) {
    console.error("Erro ao carregar histórico acadêmico:", error);
    return NextResponse.json({ error: "Não foi possível carregar o histórico acadêmico." }, { status: 500 });
  }
}

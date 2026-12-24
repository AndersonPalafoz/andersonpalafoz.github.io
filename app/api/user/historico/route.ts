import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db, getUserEnrollments } from "@/lib/db";
import { attendances, classSessions, userActivityProgress } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const dbUser = auth.user;

    const [enrollments, activitiesProgress] = await Promise.all([
      getUserEnrollments(dbUser.id, { includeInactive: true }),
      db.select({
      id: userActivityProgress.id,
      score: userActivityProgress.score,
      status: userActivityProgress.status,
      teacherFeedback: userActivityProgress.teacherFeedback,
      submittedAt: userActivityProgress.submittedAt,
      }).from(userActivityProgress).where(eq(userActivityProgress.userId, dbUser.id)),
    ]);

    const studentAttendances = await db.select({
      id: attendances.id,
      present: attendances.present,
      status: attendances.status,
      notes: attendances.notes,
      recordedAt: attendances.recordedAt,
      sessionTitle: classSessions.title,
      scheduledAt: classSessions.scheduledAt,
      modality: classSessions.modality,
    }).from(attendances)
      .innerJoin(classSessions, eq(attendances.sessionId, classSessions.id))
      .where(eq(attendances.studentId, dbUser.id));

    return NextResponse.json({
      enrollments,
      activities: activitiesProgress,
      attendances: studentAttendances,
    });
  } catch (error) {
    console.error("Erro ao carregar histórico acadêmico:", error);
    return NextResponse.json({ error: "Não foi possível carregar o histórico." }, { status: 500 });
  }
}

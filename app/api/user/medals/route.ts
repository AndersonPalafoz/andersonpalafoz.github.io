import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { and, eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";
import { activities, lessonProgress, lessons, medalsCatalog, modules, speakingAttempts, userActivityProgress, userMedals } from "@/drizzle/schema";
import { PILOT_MEDALS } from "@/lib/medal-pilot-catalog";
import { medalProgressFor } from "@/lib/medal-progress";
import { calculateStreakDays } from "@/lib/gamification";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const user = auth.user;

  const [storedCatalog, grants, completedLessonRows, allLessonRows, speakingRows, listeningRows, activityDateRows] = await Promise.all([
    db.select({
      id: medalsCatalog.id,
      code: medalsCatalog.code,
      title: medalsCatalog.title,
      description: medalsCatalog.description,
      icon: medalsCatalog.icon,
      category: medalsCatalog.category,
      requirement: medalsCatalog.requirement,
    }).from(medalsCatalog),
    db.select({ medalCode: userMedals.medalCode, awardedAt: userMedals.createdAt, grantType: userMedals.grantType, notes: userMedals.notes })
      .from(userMedals)
      .where(eq(userMedals.userId, user.id)),
    db.select({ lessonId: lessonProgress.lessonId, completedAt: lessonProgress.completedAt })
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, user.id), eq(lessonProgress.completed, 1))),
    db.select({ lessonId: lessons.id, courseId: modules.courseId })
      .from(lessons)
      .innerJoin(modules, eq(lessons.moduleId, modules.id)),
    db.selectDistinct({ activityId: speakingAttempts.activityId })
      .from(speakingAttempts)
      .where(eq(speakingAttempts.userId, user.id)),
    db.selectDistinct({ activityId: userActivityProgress.activityId })
      .from(userActivityProgress)
      .innerJoin(activities, eq(userActivityProgress.activityId, activities.id))
      .where(and(
        eq(userActivityProgress.userId, user.id),
        eq(userActivityProgress.status, "completed"),
        eq(activities.type, "listening"),
      )),
    db.select({ completedAt: userActivityProgress.completedAt })
      .from(userActivityProgress)
      .where(and(eq(userActivityProgress.userId, user.id), eq(userActivityProgress.status, "completed"))),
  ]);

  const completedLessonIds = new Set(completedLessonRows.map((row) => row.lessonId));
  const lessonsByCourse = new Map<number, { total: number; completed: number }>();
  for (const row of allLessonRows) {
    const entry = lessonsByCourse.get(row.courseId) ?? { total: 0, completed: 0 };
    entry.total += 1;
    if (completedLessonIds.has(row.lessonId)) entry.completed += 1;
    lessonsByCourse.set(row.courseId, entry);
  }
  const bestCoursePercent = Math.max(0, ...Array.from(lessonsByCourse.values()).map(
    (entry) => (entry.total > 0 ? (entry.completed / entry.total) * 100 : 0),
  ));
  const streakDays = calculateStreakDays([
    ...completedLessonRows.map((row) => row.completedAt),
    ...activityDateRows.map((row) => row.completedAt),
  ]);
  const counts = {
    completedLessons: completedLessonRows.length,
    bestCoursePercent,
    distinctSpeakingActivities: speakingRows.length,
    distinctListeningActivities: listeningRows.length,
    streakDays,
  };

  const storedCodes = new Set(storedCatalog.map((medal) => medal.code));
  const grantsByCode = new Map(grants.map((grant) => [grant.medalCode, grant]));
  const catalog = [
    ...storedCatalog,
    ...PILOT_MEDALS.filter((medal) => !storedCodes.has(medal.code)).map((medal) => ({ ...medal, id: -1 })),
  ].sort((a, b) => a.category.localeCompare(b.category, "pt-BR") || a.title.localeCompare(b.title, "pt-BR"));

  return NextResponse.json({ medals: catalog.map((medal) => {
    const grant = grantsByCode.get(medal.code);
    return {
      ...medal,
      awardedAt: grant?.awardedAt ?? null,
      grantType: grant?.grantType ?? null,
      notes: grant?.notes ?? null,
      unlocked: Boolean(grant),
      progress: medalProgressFor(medal.code, counts),
    };
  }) }, { headers: { "Cache-Control": "no-store" } });
}

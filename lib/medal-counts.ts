import { and, eq, gte, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  activities,
  certificates,
  lessonProgress,
  lessons,
  modules,
  speakingAttempts,
  userActivityProgress,
  writingAttempts,
} from "@/drizzle/schema";
import { calculateStreakDays } from "@/lib/gamification";
import type { MedalCounts } from "@/lib/medal-triggers";

/**
 * Contagens reais (servidor) que alimentam gatilhos e progresso das medalhas.
 * Taxonomia de habilidade vem de activities.metadata.skill, definida pelo
 * professor e lida aqui — nunca de dado enviado pelo aluno. Nota vazia
 * (score null) não satisfaz gte, então nunca conta como nota mínima.
 */
export async function loadMedalCounts(userId: number): Promise<MedalCounts> {
  const skillIs = (skill: string) => sql`${activities.metadata}->>'skill' = ${skill}`;
  const completedBySkill = (skill: string, minScore?: number) =>
    db
      .selectDistinct({ activityId: userActivityProgress.activityId })
      .from(userActivityProgress)
      .innerJoin(activities, eq(userActivityProgress.activityId, activities.id))
      .where(
        and(
          eq(userActivityProgress.userId, userId),
          eq(userActivityProgress.status, "completed"),
          skillIs(skill),
          ...(minScore === undefined ? [] : [gte(userActivityProgress.score, minScore)]),
        ),
      );

  const [
    completedLessonRows,
    allLessonRows,
    speakingRows,
    listeningRows,
    readingRows,
    vocabularyRows,
    grammarRows,
    quizRows,
    writingRows,
    rewriteRows,
    certificateRows,
    activityDateRows,
  ] = await Promise.all([
    db
      .select({ lessonId: lessonProgress.lessonId, completedAt: lessonProgress.completedAt })
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.completed, 1))),
    db
      .select({ lessonId: lessons.id, courseId: modules.courseId })
      .from(lessons)
      .innerJoin(modules, eq(lessons.moduleId, modules.id)),
    db
      .selectDistinct({ activityId: speakingAttempts.activityId })
      .from(speakingAttempts)
      .where(eq(speakingAttempts.userId, userId)),
    db
      .selectDistinct({ activityId: userActivityProgress.activityId })
      .from(userActivityProgress)
      .innerJoin(activities, eq(userActivityProgress.activityId, activities.id))
      .where(
        and(
          eq(userActivityProgress.userId, userId),
          eq(userActivityProgress.status, "completed"),
          eq(activities.type, "listening"),
        ),
      ),
    completedBySkill("reading"),
    completedBySkill("vocabulary"),
    completedBySkill("grammar", 70),
    db
      .selectDistinct({ activityId: userActivityProgress.activityId })
      .from(userActivityProgress)
      .innerJoin(activities, eq(userActivityProgress.activityId, activities.id))
      .where(
        and(
          eq(userActivityProgress.userId, userId),
          eq(userActivityProgress.status, "completed"),
          eq(activities.type, "quiz"),
          gte(userActivityProgress.score, 80),
        ),
      ),
    db
      .selectDistinct({ activityId: writingAttempts.activityId })
      .from(writingAttempts)
      .where(and(eq(writingAttempts.userId, userId), ne(writingAttempts.status, "draft"))),
    db
      .select({ id: writingAttempts.id })
      .from(writingAttempts)
      .where(
        and(
          eq(writingAttempts.userId, userId),
          ne(writingAttempts.status, "draft"),
          gte(writingAttempts.attemptNumber, 2),
        ),
      ),
    db.select({ id: certificates.id }).from(certificates).where(eq(certificates.userId, userId)),
    db
      .select({ completedAt: userActivityProgress.completedAt })
      .from(userActivityProgress)
      .where(and(eq(userActivityProgress.userId, userId), eq(userActivityProgress.status, "completed"))),
  ]);

  const completedLessonIds = new Set(completedLessonRows.map((row) => row.lessonId));
  const lessonsByCourse = new Map<number, { total: number; completed: number }>();
  for (const row of allLessonRows) {
    const entry = lessonsByCourse.get(row.courseId) ?? { total: 0, completed: 0 };
    entry.total += 1;
    if (completedLessonIds.has(row.lessonId)) entry.completed += 1;
    lessonsByCourse.set(row.courseId, entry);
  }
  let bestCoursePercent = 0;
  let bestCourseTotalLessons = 0;
  for (const entry of lessonsByCourse.values()) {
    const percent = entry.total > 0 ? (entry.completed / entry.total) * 100 : 0;
    if (percent > bestCoursePercent) {
      bestCoursePercent = percent;
      bestCourseTotalLessons = entry.total;
    }
  }

  return {
    completedLessons: completedLessonRows.length,
    bestCoursePercent,
    bestCourseTotalLessons,
    distinctSpeakingActivities: speakingRows.length,
    distinctListeningActivities: listeningRows.length,
    distinctReadingActivities: readingRows.length,
    distinctWritingActivities: writingRows.length,
    writingRewrites: rewriteRows.length,
    distinctVocabularyActivities: vocabularyRows.length,
    distinctGrammarActivities: grammarRows.length,
    distinctQuizActivities: quizRows.length,
    certificates: certificateRows.length,
    streakDays: calculateStreakDays([
      ...completedLessonRows.map((row) => row.completedAt),
      ...activityDateRows.map((row) => row.completedAt),
    ]),
  };
}

import { isAdminRole } from "@/lib/role-capabilities";
import { sql, and, eq, gte, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { lessonProgress, userActivityProgress, userGamificationPoints } from "@/drizzle/schema";
import { awardMedalIfEligible } from "@/lib/medal-awards";

export const LESSON_COMPLETION_XP = 10;
export const ACTIVITY_COMPLETION_XP = 10;

const STREAK_BONUSES = new Map<number, number>([
  [7, 50],
  [14, 100],
  [30, 250],
  [60, 500],
  [100, 1000],
]);

const STREAK_MILESTONES = [...STREAK_BONUSES.keys()].sort((a, b) => a - b);

/**
 * Faixas por pontos acumulados (constância/participação). NÃO são nível de
 * inglês medido nem CEFR: quem mede nível é o teste de nível/avaliação.
 * Os limites são deliberadamente amplos no início (onde XP por
 * aula/atividade domina) e mais espaçados depois (onde bônus de sequência
 * passam a pesar mais).
 */
const LEVEL_TIERS: ReadonlyArray<{ minPoints: number; level: string }> = [
  { minPoints: 3000, level: "Mestre" },
  { minPoints: 1500, level: "Avançado" },
  { minPoints: 700, level: "Intermediário Alto" },
  { minPoints: 300, level: "Intermediário" },
  { minPoints: 100, level: "Iniciante" },
  { minPoints: 0, level: "Explorador" },
];

export function computeLevelForPoints(points: number): string {
  const tier = LEVEL_TIERS.find((t) => points >= t.minPoints);
  return tier?.level ?? "Explorador";
}

const LOOKBACK_DAYS = 365;

export const STREAK_TIME_ZONE = "America/Bahia";

const bahiaDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: STREAK_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Dia civil do aluno em America/Bahia (estudar 22h-23h59 em Salvador conta naquele dia). */
export function bahiaDateKey(date: Date): string {
  return bahiaDayFormat.format(date); // YYYY-MM-DD
}

function shiftDateKey(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d));
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/**
 * Sequência de dias civis (America/Bahia) com estudo, terminando hoje ou
 * ontem (ontem mantém a sequência viva até o fim de hoje, sem punir quem
 * ainda não estudou hoje).
 */
export function calculateStreakDays(activityDates: readonly (Date | null | undefined)[], today = new Date()) {
  const validDates = (activityDates || []).filter((d): d is Date => d instanceof Date && !isNaN(d.getTime()));
  const dateKeys = new Set(validDates.map(bahiaDateKey));
  let cursor = bahiaDateKey(today);
  if (!dateKeys.has(cursor)) cursor = shiftDateKey(cursor, -1);
  let streak = 0;
  while (dateKeys.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function getStreakBonus(streakDays: number) {
  return STREAK_BONUSES.get(streakDays) ?? 0;
}

export async function awardCompletionXp(userId: number, amount: number) {
  const [record] = await db
    .insert(userGamificationPoints)
    .values({
      userId,
      points: amount,
      level: computeLevelForPoints(amount),
      streakDays: 0,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userGamificationPoints.userId,
      set: {
        points: sql`${userGamificationPoints.points} + ${amount}`,
        updatedAt: new Date(),
      },
    })
    .returning({ points: userGamificationPoints.points });

  const totalPoints = record?.points ?? amount;
  const level = computeLevelForPoints(totalPoints);
  await db
    .update(userGamificationPoints)
    .set({ level })
    .where(and(eq(userGamificationPoints.userId, userId)));

  return totalPoints;
}

export const awardLessonCompletionXp = (userId: number) => awardCompletionXp(userId, LESSON_COMPLETION_XP);

/**
 * Recalcula a sequência atual de estudos do aluno e concede, de forma
 * idempotente, o bônus de qualquer marco (7/14/30/60/100 dias) que ele
 * tenha alcançado desde a última verificação. A coluna `streakDays` de
 * `user_gamification_points` guarda o maior marco já verificado/premiado
 * para este usuário, evitando conceder o mesmo bônus duas vezes.
 */
export async function checkAndAwardStreakBonus(userId: number): Promise<{ streakDays: number; bonusAwarded: number }> {
  const lookbackStart = new Date();
  lookbackStart.setUTCDate(lookbackStart.getUTCDate() - LOOKBACK_DAYS);

  const [lessonDates, activityDates, pointsRecord] = await Promise.all([
    db.select({ completedAt: lessonProgress.completedAt })
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.completed, 1), isNotNull(lessonProgress.completedAt), gte(lessonProgress.completedAt, lookbackStart))),
    db.select({ completedAt: userActivityProgress.completedAt })
      .from(userActivityProgress)
      .where(and(eq(userActivityProgress.userId, userId), eq(userActivityProgress.status, "completed"), isNotNull(userActivityProgress.completedAt), gte(userActivityProgress.completedAt, lookbackStart))),
    db.query.userGamificationPoints.findFirst({ where: eq(userGamificationPoints.userId, userId) }),
  ]);

  const currentStreak = calculateStreakDays([
    ...lessonDates.map((row) => row.completedAt).filter((d): d is Date => d instanceof Date),
    ...activityDates.map((row) => row.completedAt).filter((d): d is Date => d instanceof Date),
  ]);

  const previouslyCheckedStreak = pointsRecord?.streakDays ?? 0;
  const newlyReachedMilestones = STREAK_MILESTONES.filter((m) => m > previouslyCheckedStreak && m <= currentStreak);
  const bonusAwarded = newlyReachedMilestones.reduce((sum, m) => sum + getStreakBonus(m), 0);

  if (bonusAwarded > 0) {
    await awardCompletionXp(userId, bonusAwarded);
  }
  if (currentStreak >= 7) { // reavalia sempre: marco antigo/revogação não pode travar a medalha
    await awardMedalIfEligible({ userId, medalCode: "constancia-na-trilha" });
  }
  if (currentStreak >= 30) {
    await awardMedalIfEligible({ userId, medalCode: "constancia-de-um-mes" });
  }
  // streakDays guarda o maior marco já verificado/premiado (nunca regride):
  // regredir permitiria premiar o mesmo marco de novo após uma pausa.
  // A sequência ATUAL é sempre recalculada das datas (calculateStreakDays).
  if (currentStreak > previouslyCheckedStreak) {
    await db.update(userGamificationPoints).set({ streakDays: currentStreak }).where(eq(userGamificationPoints.userId, userId));
  }

  return { streakDays: currentStreak, bonusAwarded };
}

export function isApprovedStudentSession(session: { user?: { approvalStatus?: string | null; role?: string | null } } | null | undefined) {
  if (!session?.user) return false;
  if (isAdminRole(session.user.role)) return true;
  return session.user.approvalStatus === "approved";
}

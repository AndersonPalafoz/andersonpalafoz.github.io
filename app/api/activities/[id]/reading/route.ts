import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { requireApprovedUser } from "@/lib/admin-auth";
import { hasCourseProgressAccess } from "@/lib/course-access";
import { db } from "@/lib/db";
import {
  gradeReading,
  parseReadingMetadata,
  sanitizeReadingForStudent,
} from "@/lib/reading";
import { activities, courses, userActivityProgress } from "@/drizzle/schema";
import { awardEligibleMedals } from "@/lib/medal-evaluate";
import { activityVisibleToStudent } from "@/lib/task-metadata";

/**
 * Reading interativo (Fase 3, sem migração): atividade existente com
 * metadata.skill="reading". GET devolve texto/perguntas SEM gabarito;
 * POST corrige no servidor, devolve explicações e registra progresso
 * na tabela existente (userActivityProgress, nota = % de acertos).
 */

async function loadReadingActivity(idParam: string) {
  const activityId = Number(idParam);
  if (!Number.isInteger(activityId) || activityId <= 0) return null;
  const activity = await db.query.activities.findFirst({
    where: eq(activities.id, activityId),
  });
  if (!activity) return null;
  const reading = parseReadingMetadata(activity.metadata);
  if (!reading) return null;
  return { activity, reading };
}

async function requireStudent(courseId: number, metadata?: unknown) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return { error: NextResponse.json({ error: "Autenticação necessária." }, { status: 401 }) };
  }
  const auth = await requireApprovedUser();
  if (!auth) {
    return { error: NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 }) };
  }
  const course = await db.query.courses.findFirst({
    where: eq(courses.id, courseId),
  });
  if (!(await hasCourseProgressAccess(auth.user, course))) {
    return {
      error: NextResponse.json(
        { error: "Matricule-se no curso para fazer esta leitura." },
        { status: 403 },
      ),
    };
  }
  if (auth.user.role === "user" && metadata !== undefined && !activityVisibleToStudent(metadata, auth.user.id)) {
    return { error: NextResponse.json({ error: "Atividade de Reading não encontrada." }, { status: 404 }) };
  }
  return { user: auth.user };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const loaded = await loadReadingActivity((await context.params).id);
  if (!loaded) {
    return NextResponse.json({ error: "Atividade de Reading não encontrada." }, { status: 404 });
  }
  const { error } = await requireStudent(loaded.activity.courseId, loaded.activity.metadata);
  if (error) return error;
  return NextResponse.json(
    {
      activityId: loaded.activity.id,
      title: loaded.activity.title,
      reading: sanitizeReadingForStudent(loaded.reading),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const loaded = await loadReadingActivity((await context.params).id);
  if (!loaded) {
    return NextResponse.json({ error: "Atividade de Reading não encontrada." }, { status: 404 });
  }
  const { user, error } = await requireStudent(loaded.activity.courseId, loaded.activity.metadata);
  if (error || !user) return error!;

  const body = (await request.json().catch(() => ({}))) as {
    answers?: Record<string, unknown>;
  };
  const grade = gradeReading(loaded.reading, body.answers ?? {});

  const current = await db.query.userActivityProgress.findFirst({
    where: and(
      eq(userActivityProgress.userId, user.id),
      eq(userActivityProgress.activityId, loaded.activity.id),
    ),
  });
  const values = {
    status: "completed" as const,
    score: grade.percent,
    submittedAt: new Date(),
    completedAt: new Date(),
  };
  if (current) {
    await db
      .update(userActivityProgress)
      .set(values)
      .where(eq(userActivityProgress.id, current.id));
  } else {
    await db.insert(userActivityProgress).values({
      userId: user.id,
      activityId: loaded.activity.id,
      ...values,
    });
  }

  const awardedMedals = await awardEligibleMedals(user.id);
  return NextResponse.json(
    { ...grade, awardedMedals },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

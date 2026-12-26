import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { activities, courses, userActivityProgress, writingAttempts } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";
import { hasCourseProgressAccess } from "@/lib/course-access";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { awardEligibleMedals } from "@/lib/medal-evaluate";
import {
  countWords,
  parseWritingPromptConfig,
  validateWritingSubmission,
  WRITING_MAX_CHARS,
} from "@/lib/writing";
import { activityVisibleToStudent } from "@/lib/task-metadata";

const noStore = { headers: { "Cache-Control": "private, no-store" } };

async function loadWritingActivity(user: { id: number; role: string }, activityId: number) {
  const activity = await db.query.activities.findFirst({ where: eq(activities.id, activityId) });
  if (!activity || (user.role === "user" && !activityVisibleToStudent(activity.metadata, user.id))) return { error: NextResponse.json({ error: "Atividade não encontrada." }, { status: 404 }) };
  if (activity.type !== "writing") {
    return { error: NextResponse.json({ error: "A atividade informada não é de Writing." }, { status: 400 }) };
  }
  const course = await db.query.courses.findFirst({ where: eq(courses.id, activity.courseId) });
  if (!(await hasCourseProgressAccess(user, course))) {
    return { error: NextResponse.json({ error: "Matricule-se no curso para escrever e registrar progresso." }, { status: 403 }) };
  }
  return { activity };
}

function parseActivityId(value: unknown) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Histórico do próprio aluno: rascunho (autosave) + versões entregues. */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const activityId = parseActivityId(request.nextUrl.searchParams.get("activityId"));
    if (!activityId) return NextResponse.json({ error: "activityId inválido." }, { status: 400 });
    const loaded = await loadWritingActivity(auth.user, activityId);
    if (loaded.error) return loaded.error;

    const rows = await db.query.writingAttempts.findMany({
      where: and(eq(writingAttempts.userId, auth.user.id), eq(writingAttempts.activityId, activityId)),
      orderBy: desc(writingAttempts.attemptNumber),
    });
    return NextResponse.json(
      {
        prompt: parseWritingPromptConfig(loaded.activity.metadata),
        draft: rows.find((row) => row.status === "draft") ?? null,
        attempts: rows.filter((row) => row.status !== "draft"),
      },
      noStore,
    );
  } catch (error) {
    console.error("Error listing writing attempts:", error);
    return NextResponse.json({ error: "Não foi possível carregar seu histórico de Writing." }, { status: 500 });
  }
}

/** Autosave do rascunho no servidor (attemptNumber 0). Não entrega nada. */
export async function PUT(request: NextRequest) {
  try {
    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    if (!(await allowLimitedRequest("writing-draft-user", String(auth.user.id), 60))) {
      return NextResponse.json({ error: "Muitas solicitações em pouco tempo." }, { status: 429 });
    }
    const body = await request.json().catch(() => null);
    const activityId = parseActivityId(body?.activityId);
    const text = typeof body?.text === "string" ? body.text : null;
    if (!activityId || text === null || text.length > WRITING_MAX_CHARS) {
      return NextResponse.json({ error: "Envie activityId e um texto válido." }, { status: 400 });
    }
    const loaded = await loadWritingActivity(auth.user, activityId);
    if (loaded.error) return loaded.error;

    const [draft] = await db
      .insert(writingAttempts)
      .values({
        userId: auth.user.id,
        activityId,
        attemptNumber: 0,
        status: "draft",
        bodyText: text,
        wordCount: countWords(text),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [writingAttempts.userId, writingAttempts.activityId, writingAttempts.attemptNumber],
        set: { bodyText: text, wordCount: countWords(text), status: "draft", updatedAt: new Date() },
      })
      .returning();
    return NextResponse.json({ draft }, noStore);
  } catch (error) {
    console.error("Error saving writing draft:", error);
    return NextResponse.json({ error: "Não foi possível salvar o rascunho." }, { status: 500 });
  }
}

/** Entrega: converte o rascunho (ou o texto enviado) na próxima versão. */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    if (!(await allowLimitedRequest("writing-submit-user", String(auth.user.id), 10))) {
      return NextResponse.json({ error: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." }, { status: 429 });
    }
    const body = await request.json().catch(() => null);
    const activityId = parseActivityId(body?.activityId);
    const text = typeof body?.text === "string" ? body.text : null;
    if (!activityId || text === null) {
      return NextResponse.json({ error: "Envie activityId e o texto." }, { status: 400 });
    }
    const loaded = await loadWritingActivity(auth.user, activityId);
    if (loaded.error) return loaded.error;

    const validation = validateWritingSubmission(text, parseWritingPromptConfig(loaded.activity.metadata));
    if (!validation.ok) return NextResponse.json({ error: validation.error }, { status: 400 });

    const attempt = await db.transaction(async (tx) => {
      const [latest] = await tx
        .select({ max: sql<number>`coalesce(max(${writingAttempts.attemptNumber}), 0)` })
        .from(writingAttempts)
        .where(and(eq(writingAttempts.userId, auth.user.id), eq(writingAttempts.activityId, activityId)));
      const attemptNumber = Number(latest?.max ?? 0) + 1;
      const [created] = await tx
        .insert(writingAttempts)
        .values({
          userId: auth.user.id,
          activityId,
          attemptNumber,
          status: "submitted",
          bodyText: text,
          wordCount: validation.wordCount,
          submittedAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();
      // Rascunho entregue não fica duplicado; versões anteriores permanecem.
      await tx
        .delete(writingAttempts)
        .where(
          and(
            eq(writingAttempts.userId, auth.user.id),
            eq(writingAttempts.activityId, activityId),
            eq(writingAttempts.attemptNumber, 0),
          ),
        );
      const progress = await tx.query.userActivityProgress.findFirst({
        where: and(eq(userActivityProgress.userId, auth.user.id), eq(userActivityProgress.activityId, activityId)),
      });
      const values = {
        status: "in_progress" as const,
        score: sql`NULL`,
        teacherFeedback: null,
        submittedAt: new Date(),
        completedAt: null,
      };
      if (progress) {
        await tx.update(userActivityProgress).set(values).where(eq(userActivityProgress.id, progress.id));
      } else {
        await tx.insert(userActivityProgress).values({ userId: auth.user.id, activityId, ...values });
      }
      return created;
    });

    const awardedMedals = await awardEligibleMedals(auth.user.id);
    return NextResponse.json({ success: true, attempt, awardedMedals }, noStore);
  } catch (error) {
    console.error("Error submitting writing attempt:", error);
    return NextResponse.json({ error: "Não foi possível entregar o texto." }, { status: 500 });
  }
}

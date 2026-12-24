import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { verifyPassword } from "@/lib/password";
import {
  certificates,
  enrollments,
  lessonProgress,
  speakingAttempts,
  userActivityProgress,
  userGamificationPoints,
  userMedals,
} from "@/drizzle/schema";

export const dynamic = "force-dynamic";

/**
 * Exportação dos dados da própria conta (autoatendimento de privacidade).
 * Só a conta autenticada, sem hash de senha, sem URLs assinadas de áudio e
 * sem dados de terceiros. Conta com senha exige a senha atual
 * (reautenticação): sessão aberta sozinha não baixa CPF/telefone/
 * transcrições. Conta só-Google/sem senha segue só com a sessão até
 * existir fluxo próprio de reautenticação (gate registrado).
 */
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  const user = auth.user;
  const parsed = await readLimitedJsonObject(request, 4096).catch(() => null);
  const currentPassword = parsed?.ok ? stringField(parsed.value, "currentPassword") : "";
  if (user.passwordHash) {
    if (!(await allowLimitedRequest("user-reauth", String(user.id), 10))) {
      return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429, headers: { "Cache-Control": "private, no-store" } });
    }
    if (!currentPassword || !verifyPassword(currentPassword, user.passwordHash)) {
      return NextResponse.json(
        { error: "Informe sua senha atual para baixar seus dados.", code: "reauth_required" },
        { status: 403, headers: { "Cache-Control": "private, no-store" } },
      );
    }
  }
  if (!(await allowLimitedRequest("user-data-export", String(user.id), 5))) {
    return NextResponse.json({ error: "Muitas exportações em pouco tempo. Tente novamente mais tarde." }, { status: 429, headers: { "Cache-Control": "private, no-store" } });
  }

  const [enrollmentRows, lessonRows, activityRows, speakingRows, medalRows, pointsRows, certificateRows] = await Promise.all([
    db.select({ courseId: enrollments.courseId, status: enrollments.status, createdAt: enrollments.enrolledAt })
      .from(enrollments).where(eq(enrollments.userId, user.id)),
    db.select({ lessonId: lessonProgress.lessonId, completed: lessonProgress.completed, completedAt: lessonProgress.completedAt })
      .from(lessonProgress).where(eq(lessonProgress.userId, user.id)),
    db.select({
      activityId: userActivityProgress.activityId,
      status: userActivityProgress.status,
      score: userActivityProgress.score,
      teacherFeedback: userActivityProgress.teacherFeedback,
      submittedAt: userActivityProgress.submittedAt,
      completedAt: userActivityProgress.completedAt,
    }).from(userActivityProgress).where(eq(userActivityProgress.userId, user.id)),
    db.select({
      activityId: speakingAttempts.activityId,
      attemptNumber: speakingAttempts.attemptNumber,
      transcript: speakingAttempts.transcript,
      aiScore: speakingAttempts.aiScore,
      teacherFeedback: speakingAttempts.teacherFeedback,
      submittedAt: speakingAttempts.submittedAt,
    }).from(speakingAttempts).where(eq(speakingAttempts.userId, user.id)),
    db.select({ medalCode: userMedals.medalCode, grantType: userMedals.grantType, notes: userMedals.notes, createdAt: userMedals.createdAt })
      .from(userMedals).where(eq(userMedals.userId, user.id)),
    db.select({ points: userGamificationPoints.points, level: userGamificationPoints.level, streakDays: userGamificationPoints.streakDays })
      .from(userGamificationPoints).where(eq(userGamificationPoints.userId, user.id)),
    db.select({ courseId: certificates.courseId, certificateCode: certificates.certificateCode, issuedAt: certificates.issuedAt })
      .from(certificates).where(eq(certificates.userId, user.id)),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    profile: {
      id: user.id,
      name: user.name,
      socialName: user.socialName,
      cpf: user.cpf,
      email: user.email,
      phone: user.phone,
      location: user.location,
      bio: user.bio,
      role: user.role,
      approvalStatus: user.approvalStatus,
      createdAt: user.createdAt,
    },
    enrollments: enrollmentRows,
    lessonProgress: lessonRows,
    activityProgress: activityRows,
    speakingAttempts: speakingRows,
    medals: medalRows,
    gamification: pointsRows[0] ?? null,
    certificates: certificateRows,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="meus-dados-anderson-palafoz.json"',
      "Cache-Control": "private, no-store",
    },
  });
}

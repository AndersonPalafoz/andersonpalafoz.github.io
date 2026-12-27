import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { eq, or, sql } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { readLimitedJsonObject, stringField } from "@/lib/api-body";
import { checkSensitiveReauth } from "@/lib/reauth";
import {
  articleComments,
  attendances,
  certificates,
  contactMessages,
  courseOfferStudents,
  coursePurchases,
  courseReviews,
  directMessages,
  enrollments,
  externalStudents,
  forumPosts,
  forumReplies,
  lessonNotes,
  lessonProgress,
  manualPayments,
  materialComments,
  notifications,
  speakingAttempts,
  userActivityProgress,
  userGamificationPoints,
  userMedals,
  userVocabulary,
  wishlistItems,
  writingAttempts,
} from "@/drizzle/schema";

export const dynamic = "force-dynamic";

/**
 * Exportação dos dados da própria conta (autoatendimento de privacidade).
 * Só a conta autenticada, sem hash de senha, sem URLs assinadas de áudio e
 * sem dados de terceiros. Exige reautenticação recente (lib/reauth.ts):
 * senha atual ou login Google recente com senha digitada de novo
 * (prompt=login+max_age=0). Sessão aberta sozinha não baixa
 * CPF/telefone/transcrições, inclusive em conta só-Google.
 */
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  const user = auth.user;
  const parsed = await readLimitedJsonObject(request, 4096).catch(() => null);
  const currentPassword = parsed?.ok ? stringField(parsed.value, "currentPassword") : "";
  if (user.passwordHash && currentPassword) {
    if (!(await allowLimitedRequest("user-reauth", String(user.id), 10))) {
      return NextResponse.json({ error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429, headers: { "Cache-Control": "private, no-store" } });
    }
  }
  const reauth = checkSensitiveReauth({
    passwordHash: user.passwordHash,
    currentPassword,
    provider: auth.session.user.provider,
    reauthAt: auth.session.user.reauthAt,
  });
  if (!reauth.ok) {
    return NextResponse.json(
      {
        error: reauth.code === "google_reauth_required"
          ? "Confirme sua identidade com o Google para baixar seus dados."
          : "Informe sua senha atual ou confirme com o Google para baixar seus dados.",
        code: reauth.code,
      },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  if (!(await allowLimitedRequest("user-data-export", String(user.id), 5))) {
    return NextResponse.json({ error: "Muitas exportações em pouco tempo. Tente novamente mais tarde." }, { status: 429, headers: { "Cache-Control": "private, no-store" } });
  }

  // Teto por categoria para a exportação não virar despejo ilimitado;
  // truncamento é declarado no arquivo, nunca silencioso.
  const LIMIT = 1000;
  const emailLower = user.email?.trim().toLowerCase() || null;
  const [
    enrollmentRows, lessonRows, activityRows, speakingRows, medalRows, pointsRows, certificateRows,
    writingRows, vocabularyRows, noteRows, wishlistRows, messageRows, forumPostRows, forumReplyRows,
    materialCommentRows, reviewRows, purchaseRows, manualPaymentRows, attendanceRows,
    externalStudentRows, offerStudentRows, notificationRows, contactRows, articleCommentRows,
  ] = await Promise.all([
    db.select({ courseId: enrollments.courseId, status: enrollments.status, createdAt: enrollments.enrolledAt, completedAt: enrollments.completedAt })
      .from(enrollments).where(eq(enrollments.userId, user.id)).limit(LIMIT),
    db.select({ lessonId: lessonProgress.lessonId, completed: lessonProgress.completed, completedAt: lessonProgress.completedAt })
      .from(lessonProgress).where(eq(lessonProgress.userId, user.id)).limit(LIMIT),
    db.select({
      activityId: userActivityProgress.activityId,
      status: userActivityProgress.status,
      score: userActivityProgress.score,
      teacherFeedback: userActivityProgress.teacherFeedback,
      submittedAt: userActivityProgress.submittedAt,
      completedAt: userActivityProgress.completedAt,
    }).from(userActivityProgress).where(eq(userActivityProgress.userId, user.id)).limit(LIMIT),
    db.select({
      activityId: speakingAttempts.activityId,
      attemptNumber: speakingAttempts.attemptNumber,
      transcript: speakingAttempts.transcript,
      aiScore: speakingAttempts.aiScore,
      aiFeedback: speakingAttempts.aiFeedback,
      teacherFeedback: speakingAttempts.teacherFeedback,
      submittedAt: speakingAttempts.submittedAt,
    }).from(speakingAttempts).where(eq(speakingAttempts.userId, user.id)).limit(LIMIT),
    db.select({ medalCode: userMedals.medalCode, grantType: userMedals.grantType, notes: userMedals.notes, createdAt: userMedals.createdAt })
      .from(userMedals).where(eq(userMedals.userId, user.id)).limit(LIMIT),
    db.select({ points: userGamificationPoints.points, level: userGamificationPoints.level, streakDays: userGamificationPoints.streakDays })
      .from(userGamificationPoints).where(eq(userGamificationPoints.userId, user.id)).limit(1),
    db.select({ courseId: certificates.courseId, certificateCode: certificates.certificateCode, level: certificates.level, issuedAt: certificates.issuedAt })
      .from(certificates).where(eq(certificates.userId, user.id)).limit(LIMIT),
    db.select({
      activityId: writingAttempts.activityId,
      attemptNumber: writingAttempts.attemptNumber,
      status: writingAttempts.status,
      bodyText: writingAttempts.bodyText,
      wordCount: writingAttempts.wordCount,
      score: writingAttempts.score,
      teacherFeedback: writingAttempts.teacherFeedback,
      submittedAt: writingAttempts.submittedAt,
      feedbackAt: writingAttempts.feedbackAt,
    }).from(writingAttempts).where(eq(writingAttempts.userId, user.id)).limit(LIMIT),
    db.select({ word: userVocabulary.word, translationPt: userVocabulary.translationPt, definition: userVocabulary.definition, sentence: userVocabulary.sentence, savedAt: userVocabulary.savedAt })
      .from(userVocabulary).where(eq(userVocabulary.userId, user.id)).limit(LIMIT),
    db.select({ lessonId: lessonNotes.lessonId, note: lessonNotes.note, createdAt: lessonNotes.createdAt, updatedAt: lessonNotes.updatedAt })
      .from(lessonNotes).where(eq(lessonNotes.userId, user.id)).limit(LIMIT),
    db.select({ courseId: wishlistItems.courseId, createdAt: wishlistItems.createdAt })
      .from(wishlistItems).where(eq(wishlistItems.userId, user.id)).limit(LIMIT),
    // Mensagens: só direção e conteúdo; o outro participante não é identificado.
    db.select({ subject: directMessages.subject, body: directMessages.body, senderId: directMessages.senderId, isRead: directMessages.isRead, createdAt: directMessages.createdAt })
      .from(directMessages)
      .where(or(eq(directMessages.senderId, user.id), eq(directMessages.receiverId, user.id)))
      .limit(LIMIT),
    db.select({ title: forumPosts.title, category: forumPosts.category, content: forumPosts.content, status: forumPosts.status, createdAt: forumPosts.createdAt })
      .from(forumPosts).where(eq(forumPosts.authorId, user.id)).limit(LIMIT),
    db.select({ postId: forumReplies.postId, content: forumReplies.content, createdAt: forumReplies.createdAt })
      .from(forumReplies).where(eq(forumReplies.authorId, user.id)).limit(LIMIT),
    db.select({ materialId: materialComments.materialId, content: materialComments.content, createdAt: materialComments.createdAt })
      .from(materialComments).where(eq(materialComments.userId, user.id)).limit(LIMIT),
    db.select({ courseId: courseReviews.courseId, rating: courseReviews.rating, comment: courseReviews.comment, createdAt: courseReviews.createdAt })
      .from(courseReviews).where(eq(courseReviews.userId, user.id)).limit(LIMIT),
    db.select({ courseId: coursePurchases.courseId, stripeCheckoutSessionId: coursePurchases.stripeCheckoutSessionId, fulfilledAt: coursePurchases.fulfilledAt, createdAt: coursePurchases.createdAt })
      .from(coursePurchases).where(eq(coursePurchases.userId, user.id)).limit(LIMIT),
    db.select({ courseId: manualPayments.courseId, offerId: manualPayments.offerId, method: manualPayments.method, amount: manualPayments.amount, paidAt: manualPayments.paidAt, note: manualPayments.note })
      .from(manualPayments).where(eq(manualPayments.userId, user.id)).limit(LIMIT),
    db.select({ sessionId: attendances.sessionId, present: attendances.present, status: attendances.status, notes: attendances.notes, recordedAt: attendances.recordedAt })
      .from(attendances).where(eq(attendances.studentId, user.id)).limit(LIMIT),
    db.select({ institutionClassId: externalStudents.externalClassId, name: externalStudents.name, socialName: externalStudents.socialName, email: externalStudents.email, phone: externalStudents.phone, studentIdNumber: externalStudents.studentIdNumber, status: externalStudents.status })
      .from(externalStudents).where(eq(externalStudents.userId, user.id)).limit(LIMIT),
    db.select({ offerId: courseOfferStudents.offerId, name: courseOfferStudents.name, socialName: courseOfferStudents.socialName, email: courseOfferStudents.email, studentIdNumber: courseOfferStudents.studentIdNumber, status: courseOfferStudents.status, enrolledAt: courseOfferStudents.enrolledAt })
      .from(courseOfferStudents).where(eq(courseOfferStudents.userId, user.id)).limit(LIMIT),
    db.select({ type: notifications.type, title: notifications.title, message: notifications.message, readAt: notifications.readAt, createdAt: notifications.createdAt })
      .from(notifications).where(eq(notifications.userId, user.id)).limit(LIMIT),
    emailLower
      ? db.select({ subject: contactMessages.subject, message: contactMessages.message, createdAt: contactMessages.createdAt })
          .from(contactMessages).where(sql`lower(${contactMessages.email}) = ${emailLower}`).limit(LIMIT)
      : Promise.resolve([]),
    emailLower
      ? db.select({ articleId: articleComments.articleId, rating: articleComments.rating, comment: articleComments.comment, createdAt: articleComments.createdAt })
          .from(articleComments).where(sql`lower(${articleComments.userEmail}) = ${emailLower}`).limit(LIMIT)
      : Promise.resolve([]),
  ]);

  const truncated = [
    enrollmentRows, lessonRows, activityRows, speakingRows, medalRows, certificateRows,
    writingRows, vocabularyRows, noteRows, wishlistRows, messageRows, forumPostRows,
    forumReplyRows, materialCommentRows, reviewRows, purchaseRows, manualPaymentRows,
    attendanceRows, externalStudentRows, offerStudentRows, notificationRows, contactRows,
    articleCommentRows,
  ].some((rows) => rows.length >= LIMIT);

  const payload = {
    exportedAt: new Date().toISOString(),
    truncated,
    ...(truncated
      ? { truncatedNote: `Alguma categoria atingiu o teto de ${LIMIT} registros nesta exportação. Peça o restante pelo canal de privacidade.` }
      : {}),
    profile: {
      id: user.id,
      name: user.name,
      socialName: user.socialName,
      cpf: user.cpf,
      email: user.email,
      phone: user.phone,
      location: user.location,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      role: user.role,
      approvalStatus: user.approvalStatus,
      createdAt: user.createdAt,
      lastSignedIn: user.lastSignedIn,
    },
    enrollments: enrollmentRows,
    lessonProgress: lessonRows,
    activityProgress: activityRows,
    speakingAttempts: speakingRows,
    writingAttempts: writingRows,
    vocabulary: vocabularyRows,
    lessonNotes: noteRows,
    wishlist: wishlistRows,
    directMessages: messageRows.map((row) => ({
      direction: row.senderId === user.id ? "sent" : "received",
      subject: row.subject,
      body: row.body,
      isRead: row.isRead,
      createdAt: row.createdAt,
    })),
    forumPosts: forumPostRows,
    forumReplies: forumReplyRows,
    materialComments: materialCommentRows,
    courseReviews: reviewRows,
    purchases: purchaseRows,
    manualPayments: manualPaymentRows,
    attendances: attendanceRows,
    externalStudentRecords: externalStudentRows,
    courseOfferStudentRecords: offerStudentRows,
    notifications: notificationRows,
    contactMessages: contactRows,
    articleComments: articleCommentRows,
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

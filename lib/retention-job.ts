import { and, eq, isNotNull, isNull, lt, or } from "drizzle-orm";
import * as schema from "@/drizzle/schema";
import { db } from "@/lib/db";
import {
  RETENTION,
  TOMBSTONE_OPEN_ID_PREFIX,
  daysAgo,
  monthsAgo,
  parseStorageTarget,
  yearsAgo,
  type StorageTarget,
} from "@/lib/lgpd-policy";
import {
  alertOverdueLgpdRequests,
  deleteUserWithStorage,
  processStorageDeletionQueue,
  removeStorageTargets,
} from "@/lib/lgpd-server";

/**
 * Job diário de retenção (lote 5): executa os prazos já publicados na
 * Política de Privacidade, seção 12. Cada categoria apaga/anonimiza só o
 * que passou do prazo máximo; arquivo de bucket removido ou enfileirado
 * para retry. Retorna contagens por categoria (relatório do cron).
 *
 * Não apaga: conta ativa, dado acadêmico de curso não concluído,
 * certificado/pagamento dentro de 5 anos, conteúdo de terceiro no Drive.
 */
export async function runRetentionJob(now = new Date()) {
  const report: Record<string, number> = {};
  const count = (key: string, value: number) => {
    report[key] = (report[key] ?? 0) + value;
  };
  const supabaseOrigin = (() => {
    try {
      return process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).origin : undefined;
    } catch {
      return undefined;
    }
  })();
  const audioTargets = (values: Array<string | null>) =>
    values
      .map((value) => parseStorageTarget(value, { defaultBucket: "learning-audio", supabaseOrigin }))
      .filter((target): target is StorageTarget => target !== null);

  // Speaking: áudio+transcrição até 12 meses após o feedback. Sem coluna de
  // data do feedback, o marco conservador é o envio com feedback registrado.
  const speakingCutoff = monthsAgo(now, RETENTION.speakingAfterFeedbackMonths);
  const oldSpeaking = await db
    .select({
      id: schema.speakingAttempts.id,
      audio: schema.speakingAttempts.audioResponseUrl,
      teacherAudio: schema.speakingAttempts.teacherAudioFeedbackUrl,
    })
    .from(schema.speakingAttempts)
    .where(and(
      lt(schema.speakingAttempts.submittedAt, speakingCutoff),
      or(
        isNotNull(schema.speakingAttempts.teacherFeedback),
        isNotNull(schema.speakingAttempts.aiFeedback),
      ),
    ))
    .limit(500);
  if (oldSpeaking.length > 0) {
    await removeStorageTargets(
      audioTargets(oldSpeaking.flatMap((row) => [row.audio, row.teacherAudio])),
      "retention-speaking",
    );
    for (const row of oldSpeaking) {
      await db.delete(schema.speakingAttempts).where(eq(schema.speakingAttempts.id, row.id));
    }
    count("speakingAttemptsDeleted", oldSpeaking.length);
  }

  // Áudio em progresso de atividade: limpa o arquivo, mantém nota/feedback
  // acadêmico (prazo próprio de 2 anos abaixo).
  const oldActivityAudio = await db
    .select({
      id: schema.userActivityProgress.id,
      audio: schema.userActivityProgress.audioResponseUrl,
      teacherAudio: schema.userActivityProgress.teacherAudioFeedbackUrl,
    })
    .from(schema.userActivityProgress)
    .where(and(
      lt(schema.userActivityProgress.submittedAt, speakingCutoff),
      or(
        isNotNull(schema.userActivityProgress.audioResponseUrl),
        isNotNull(schema.userActivityProgress.teacherAudioFeedbackUrl),
      ),
    ))
    .limit(500);
  if (oldActivityAudio.length > 0) {
    await removeStorageTargets(
      audioTargets(oldActivityAudio.flatMap((row) => [row.audio, row.teacherAudio])),
      "retention-speaking",
    );
    for (const row of oldActivityAudio) {
      await db
        .update(schema.userActivityProgress)
        .set({ audioResponseUrl: null, teacherAudioFeedbackUrl: null })
        .where(eq(schema.userActivityProgress.id, row.id));
    }
    count("activityAudioCleared", oldActivityAudio.length);
  }

  const oldAssistant = await db
    .select({ id: schema.speakingAssistantHistory.id, audio: schema.speakingAssistantHistory.audioUrl })
    .from(schema.speakingAssistantHistory)
    .where(lt(schema.speakingAssistantHistory.createdAt, speakingCutoff))
    .limit(500);
  if (oldAssistant.length > 0) {
    await removeStorageTargets(audioTargets(oldAssistant.map((row) => row.audio)), "retention-speaking");
    for (const row of oldAssistant) {
      await db.delete(schema.speakingAssistantHistory).where(eq(schema.speakingAssistantHistory.id, row.id));
    }
    count("speakingAssistantDeleted", oldAssistant.length);
  }

  // Contato sem matrícula: 12 meses após o último contato (createdAt é o
  // marco disponível; mensagem respondida usa repliedAt quando mais novo).
  const contactCutoff = monthsAgo(now, RETENTION.contactMonths);
  const deletedContacts = await db
    .delete(schema.contactMessages)
    .where(and(
      lt(schema.contactMessages.createdAt, contactCutoff),
      or(isNull(schema.contactMessages.repliedAt), lt(schema.contactMessages.repliedAt, contactCutoff)),
    ))
    .returning({ id: schema.contactMessages.id });
  count("contactMessagesDeleted", deletedContacts.length);

  // Marco Civil (acesso, 6 meses): IP sai; log interno fica até 12 meses.
  const accessCutoff = monthsAgo(now, RETENTION.accessLogMonths);
  const anonymizedAccess = await db
    .update(schema.eventLogs)
    .set({ ipAddress: null })
    .where(and(isNotNull(schema.eventLogs.ipAddress), lt(schema.eventLogs.createdAt, accessCutoff)))
    .returning({ id: schema.eventLogs.id });
  count("accessLogIpsAnonymized", anonymizedAccess.length);

  const logCutoff = monthsAgo(now, RETENTION.internalLogMonths);
  for (const [key, table] of [
    ["eventLogsDeleted", schema.eventLogs],
    ["adminAuditLogsDeleted", schema.adminAuditLogs],
    ["adminActivityLogsDeleted", schema.adminActivityLogs],
  ] as const) {
    const deleted = await db
      .delete(table)
      .where(lt(table.createdAt, logCutoff))
      .returning({ id: table.id });
    count(key, deleted.length);
  }

  // Tokens/convites/rate-limit vencidos: lixo operacional, sem retenção.
  const deletedTokens = await db
    .delete(schema.passwordResetTokens)
    .where(lt(schema.passwordResetTokens.expiresAt, daysAgo(now, 30)))
    .returning({ id: schema.passwordResetTokens.id });
  count("passwordResetTokensDeleted", deletedTokens.length);

  const deletedInvites = await db
    .delete(schema.teacherInvites)
    .where(lt(schema.teacherInvites.expiresAt, monthsAgo(now, RETENTION.internalLogMonths)))
    .returning({ id: schema.teacherInvites.id });
  count("teacherInvitesDeleted", deletedInvites.length);

  const deletedRateLimits = await db
    .delete(schema.contactRateLimits)
    .where(lt(schema.contactRateLimits.windowStartedAt, daysAgo(now, 7)))
    .returning({ id: schema.contactRateLimits.keyHash });
  count("contactRateLimitsDeleted", deletedRateLimits.length);

  // Exportação interna (cópia de trabalho): registro de ZIP em 30 dias.
  const deletedZipExports = await db
    .delete(schema.teacherZipExports)
    .where(lt(schema.teacherZipExports.createdAt, daysAgo(now, RETENTION.internalExportDays)))
    .returning({ id: schema.teacherZipExports.id });
  count("teacherZipExportsDeleted", deletedZipExports.length);

  const deletedNotifications = await db
    .delete(schema.notifications)
    .where(and(isNotNull(schema.notifications.readAt), lt(schema.notifications.createdAt, logCutoff)))
    .returning({ id: schema.notifications.id });
  count("readNotificationsDeleted", deletedNotifications.length);

  // Acadêmico concluído há mais de 2 anos.
  const academicCutoff = monthsAgo(now, RETENTION.academicAfterCompletionMonths);
  const deletedWriting = await db
    .delete(schema.writingAttempts)
    .where(and(
      isNotNull(schema.writingAttempts.submittedAt),
      lt(schema.writingAttempts.submittedAt, academicCutoff),
    ))
    .returning({ id: schema.writingAttempts.id });
  count("writingAttemptsDeleted", deletedWriting.length);

  const deletedActivity = await db
    .delete(schema.userActivityProgress)
    .where(and(
      isNotNull(schema.userActivityProgress.completedAt),
      lt(schema.userActivityProgress.completedAt, academicCutoff),
    ))
    .returning({ id: schema.userActivityProgress.id });
  count("activityProgressDeleted", deletedActivity.length);

  const deletedEnrollments = await db
    .delete(schema.enrollments)
    .where(and(
      eq(schema.enrollments.status, "completed"),
      isNotNull(schema.enrollments.completedAt),
      lt(schema.enrollments.completedAt, academicCutoff),
    ))
    .returning({ id: schema.enrollments.id });
  count("completedEnrollmentsDeleted", deletedEnrollments.length);

  // Certificado/pagamento vencidos (5 anos): apaga registro e PDF.
  const certificateCutoff = yearsAgo(now, RETENTION.certificateYears);
  const oldCertificates = await db
    .select({
      id: schema.certificates.id,
      certificateUrl: schema.certificates.certificateUrl,
      signedPdfUrl: schema.certificates.signedPdfUrl,
    })
    .from(schema.certificates)
    .where(lt(schema.certificates.issuedAt, certificateCutoff))
    .limit(500);
  if (oldCertificates.length > 0) {
    const targets = oldCertificates.flatMap((row) => [
      parseStorageTarget(row.certificateUrl, { defaultBucket: "certificates", supabaseOrigin }),
      parseStorageTarget(row.signedPdfUrl, { defaultBucket: "signed-certificates", supabaseOrigin }),
    ]).filter((target): target is StorageTarget => target !== null);
    await removeStorageTargets(targets, "retention-certificate");
    for (const row of oldCertificates) {
      await db.delete(schema.certificates).where(eq(schema.certificates.id, row.id));
    }
    count("certificatesDeleted", oldCertificates.length);
  }

  const fiscalCutoff = yearsAgo(now, RETENTION.fiscalYears);
  const deletedPurchases = await db
    .delete(schema.coursePurchases)
    .where(and(
      lt(schema.coursePurchases.createdAt, fiscalCutoff),
      or(isNull(schema.coursePurchases.fulfilledAt), lt(schema.coursePurchases.fulfilledAt, fiscalCutoff)),
    ))
    .returning({ id: schema.coursePurchases.id });
  count("coursePurchasesDeleted", deletedPurchases.length);

  const deletedManualPayments = await db
    .delete(schema.manualPayments)
    .where(lt(schema.manualPayments.paidAt, fiscalCutoff))
    .returning({ id: schema.manualPayments.id });
  count("manualPaymentsDeleted", deletedManualPayments.length);

  // Conta encerrada (lixeira) há mais de 12 meses: exclusão definitiva.
  // Conta-túmulo entra aqui quando a retenção já venceu acima.
  const accountCutoff = monthsAgo(now, RETENTION.accountAfterClosureMonths);
  const expiredAccounts = await db
    .select({ id: schema.users.id, openId: schema.users.openId })
    .from(schema.users)
    .where(and(isNotNull(schema.users.deletedAt), lt(schema.users.deletedAt, accountCutoff)))
    .limit(20);
  for (const account of expiredAccounts) {
    try {
      const result = await deleteUserWithStorage(account.id);
      if (result.tombstone) {
        count("accountsAnonymizedWithRetention", 1);
      } else if (result.deleted) {
        count(
          account.openId.startsWith(TOMBSTONE_OPEN_ID_PREFIX)
            ? "tombstonesPurged"
            : "expiredAccountsDeleted",
          1,
        );
      }
    } catch (error) {
      // Bloqueio institucional (professor com turma etc.): fica para a
      // administração resolver; o job não força nem apaga terceiro.
      count("expiredAccountsBlocked", 1);
      console.error(`[retention] conta ${account.id} bloqueada:`, error);
    }
  }

  const queue = await processStorageDeletionQueue();
  count("storageQueueRemoved", queue.removed);
  count("storageQueueFailed", queue.failed);

  const overdue = await alertOverdueLgpdRequests(now);
  count("lgpdRequestsOverdueAlerted", overdue.alerted);

  return { ranAt: now.toISOString(), report };
}

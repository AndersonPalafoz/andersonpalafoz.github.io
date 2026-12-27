import { createClient } from "@supabase/supabase-js";
import { and, asc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { db, deleteUserPermanently } from "@/lib/db";
import {
  OPEN_LGPD_STATUSES,
  isRequestOverdue,
  requestAckDueAt,
  requestDueAt,
  type LgpdRequestStatus,
  type StorageTarget,
} from "@/lib/lgpd-policy";
import { lgpdRequests, notifications, storageDeletionQueue, users } from "@/drizzle/schema";

/**
 * Lote 5 LGPD — camada de servidor: trilha/SLA de pedidos, remoção de
 * objetos do Storage com fila de retry e orquestração da exclusão
 * definitiva (Neon em lib/db.ts + buckets aqui, depois do commit).
 */

const DDL = [
  `CREATE TABLE IF NOT EXISTS "lgpd_requests" (
    "id" serial PRIMARY KEY,
    "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
    "kind" varchar(32) NOT NULL DEFAULT 'deletion',
    "status" varchar(32) NOT NULL DEFAULT 'received',
    "requested_at" timestamp NOT NULL DEFAULT now(),
    "ack_due_at" timestamp NOT NULL,
    "due_at" timestamp NOT NULL,
    "acknowledged_at" timestamp,
    "completed_at" timestamp,
    "responsible_user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
    "retained_summary" text,
    "resolution_note" text,
    "overdue_alerted_at" timestamp,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "lgpd_requests_user_idx" ON "lgpd_requests" ("user_id")`,
  `CREATE INDEX IF NOT EXISTS "lgpd_requests_status_due_idx" ON "lgpd_requests" ("status", "due_at")`,
  `CREATE TABLE IF NOT EXISTS "storage_deletion_queue" (
    "id" serial PRIMARY KEY,
    "bucket" varchar(64) NOT NULL,
    "object_path" text NOT NULL,
    "reason" varchar(64) NOT NULL DEFAULT 'lgpd',
    "attempts" integer NOT NULL DEFAULT 0,
    "last_error" text,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "storage_deletion_queue_unique"
     ON "storage_deletion_queue" ("bucket", "object_path")`,
];

let ensurePromise: Promise<boolean> | null = null;

export function ensureLgpdSchema(): Promise<boolean> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        for (const statement of DDL) {
          await db.execute(sql.raw(statement));
        }
        return true;
      } catch (error) {
        console.error("Não foi possível garantir as tabelas LGPD:", error);
        ensurePromise = null;
        return false;
      }
    })();
  }
  return ensurePromise;
}

// --- Storage: remoção com fila de retry ------------------------------------

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) return null;
  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function enqueueStorageDeletions(
  targets: StorageTarget[],
  reason: string,
): Promise<number> {
  if (targets.length === 0) return 0;
  if (!(await ensureLgpdSchema())) return 0;
  await db
    .insert(storageDeletionQueue)
    .values(targets.map((target) => ({
      bucket: target.bucket,
      objectPath: target.objectPath,
      reason,
    })))
    .onConflictDoNothing();
  return targets.length;
}

/**
 * Remove objetos agora; o que falhar (ou Storage não configurado) vai para
 * a fila e o job diário tenta de novo. Nunca lança: exclusão no Neon já
 * commitou e não pode ser desfeita por falha de bucket.
 */
export async function removeStorageTargets(
  targets: StorageTarget[],
  reason: string,
): Promise<{ removed: number; queued: number }> {
  if (targets.length === 0) return { removed: 0, queued: 0 };
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const queued = await enqueueStorageDeletions(targets, reason);
    return { removed: 0, queued };
  }
  const byBucket = new Map<string, string[]>();
  for (const target of targets) {
    const list = byBucket.get(target.bucket) ?? [];
    list.push(target.objectPath);
    byBucket.set(target.bucket, list);
  }
  let removed = 0;
  const failed: StorageTarget[] = [];
  for (const [bucket, paths] of byBucket) {
    for (let index = 0; index < paths.length; index += 100) {
      const chunk = paths.slice(index, index + 100);
      const { error } = await supabase.storage.from(bucket).remove(chunk);
      if (error) {
        failed.push(...chunk.map((objectPath) => ({ bucket, objectPath })));
      } else {
        removed += chunk.length;
      }
    }
  }
  const queued = failed.length ? await enqueueStorageDeletions(failed, reason) : 0;
  return { removed, queued };
}

/** Processa a fila (job diário). Item removido sai; falha fica com attempts+1. */
export async function processStorageDeletionQueue(limit = 200) {
  if (!(await ensureLgpdSchema())) return { processed: 0, removed: 0, failed: 0 };
  const items = await db
    .select()
    .from(storageDeletionQueue)
    .orderBy(asc(storageDeletionQueue.createdAt))
    .limit(limit);
  if (items.length === 0) return { processed: 0, removed: 0, failed: 0 };
  const supabase = getSupabaseAdmin();
  if (!supabase) return { processed: 0, removed: 0, failed: items.length };

  let removed = 0;
  let failed = 0;
  for (const item of items) {
    const { error } = await supabase.storage.from(item.bucket).remove([item.objectPath]);
    if (error) {
      failed += 1;
      await db
        .update(storageDeletionQueue)
        .set({
          attempts: item.attempts + 1,
          lastError: error.message.slice(0, 500),
          updatedAt: new Date(),
        })
        .where(eq(storageDeletionQueue.id, item.id));
    } else {
      removed += 1;
      await db.delete(storageDeletionQueue).where(eq(storageDeletionQueue.id, item.id));
    }
  }
  return { processed: items.length, removed, failed };
}

// --- Exclusão definitiva orquestrada ----------------------------------------

export async function deleteUserWithStorage(id: number) {
  const result = await deleteUserPermanently(id);
  const storage = await removeStorageTargets(result.storageTargets, "lgpd-user-deletion");
  return { ...result, storage };
}

// --- Pedidos do titular (trilha + SLA) ---------------------------------------

export async function createOrGetOpenDeletionRequest(userId: number) {
  if (!(await ensureLgpdSchema())) return null;
  const [existing] = await db
    .select()
    .from(lgpdRequests)
    .where(and(
      eq(lgpdRequests.userId, userId),
      eq(lgpdRequests.kind, "deletion"),
      inArray(lgpdRequests.status, OPEN_LGPD_STATUSES),
    ))
    .orderBy(asc(lgpdRequests.requestedAt))
    .limit(1);
  if (existing) return { request: existing, alreadyRequested: true };

  const requestedAt = new Date();
  const [created] = await db
    .insert(lgpdRequests)
    .values({
      userId,
      kind: "deletion",
      status: "received",
      requestedAt,
      ackDueAt: requestAckDueAt(requestedAt),
      dueAt: requestDueAt(requestedAt),
    })
    .returning();
  return { request: created, alreadyRequested: false };
}

export async function getOwnDeletionRequest(userId: number) {
  if (!(await ensureLgpdSchema())) return null;
  const [request] = await db
    .select()
    .from(lgpdRequests)
    .where(and(eq(lgpdRequests.userId, userId), eq(lgpdRequests.kind, "deletion")))
    .orderBy(asc(lgpdRequests.requestedAt))
    .limit(1);
  return request ?? null;
}

export async function listLgpdRequests(limit = 100) {
  if (!(await ensureLgpdSchema())) return [];
  return db
    .select()
    .from(lgpdRequests)
    .orderBy(asc(lgpdRequests.dueAt))
    .limit(limit);
}

export async function updateLgpdRequest(
  id: number,
  patch: {
    status?: LgpdRequestStatus;
    responsibleUserId?: number | null;
    retainedSummary?: string | null;
    resolutionNote?: string | null;
  },
) {
  if (!(await ensureLgpdSchema())) return null;
  const now = new Date();
  const [updated] = await db
    .update(lgpdRequests)
    .set({
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.responsibleUserId !== undefined
        ? { responsibleUserId: patch.responsibleUserId }
        : {}),
      ...(patch.retainedSummary !== undefined
        ? { retainedSummary: patch.retainedSummary }
        : {}),
      ...(patch.resolutionNote !== undefined
        ? { resolutionNote: patch.resolutionNote }
        : {}),
      ...(patch.status === "in_progress" ? { acknowledgedAt: now } : {}),
      ...(patch.status && !(OPEN_LGPD_STATUSES as string[]).includes(patch.status)
        ? { completedAt: now }
        : {}),
      updatedAt: now,
    })
    .where(eq(lgpdRequests.id, id))
    .returning();
  return updated ?? null;
}

/**
 * Alerta administradores de pedido vencido (SLA de 15 dias) uma única vez
 * por pedido. Chamado pelo job diário de retenção.
 */
export async function alertOverdueLgpdRequests(now = new Date()) {
  if (!(await ensureLgpdSchema())) return { overdue: 0, alerted: 0 };
  const open = await db
    .select()
    .from(lgpdRequests)
    .where(and(
      inArray(lgpdRequests.status, OPEN_LGPD_STATUSES),
      lt(lgpdRequests.dueAt, now),
      isNull(lgpdRequests.overdueAlertedAt),
    ));
  const overdue = open.filter((request) => isRequestOverdue(request, now));
  if (overdue.length === 0) return { overdue: 0, alerted: 0 };

  const admins = await db
    .select({ id: users.id })
    .from(users)
    .where(and(inArray(users.role, ["admin", "super_admin"]), isNull(users.deletedAt)));
  for (const request of overdue) {
    if (admins.length > 0) {
      await db.insert(notifications).values(
        admins.map((admin) => ({
          userId: admin.id,
          type: "lgpd_request_overdue",
          title: "Pedido LGPD vencido",
          message: `O pedido de exclusão nº ${request.id} passou do prazo de 15 dias da política de privacidade.`,
          metadata: JSON.stringify({ lgpdRequestId: request.id, dueAt: request.dueAt.toISOString() }),
          readAt: null,
        })),
      );
    }
    await db
      .update(lgpdRequests)
      .set({ overdueAlertedAt: now, updatedAt: now })
      .where(eq(lgpdRequests.id, request.id));
  }
  return { overdue: overdue.length, alerted: overdue.length };
}

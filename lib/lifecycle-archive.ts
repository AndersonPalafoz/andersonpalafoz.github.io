import { and, desc, eq, inArray } from "drizzle-orm";
import { adminActivityLogs } from "@/drizzle/schema";
import { db } from "@/lib/db";

/**
 * Arquivamento reversível sem migração nova em produção.
 *
 * Cursos, materiais, usuários, turmas externas e ofertas já têm deletedAt.
 * Aula, módulo, tarefa/avaliação, chamada e nota não têm coluna própria;
 * para essas entidades o estado arquivado é o último evento de ciclo de
 * vida gravado em admin_activity_logs (tabela já existente e auditável).
 * Restaurar grava novo evento; excluir definitivamente apaga a linha e os
 * dependentes, mantendo apenas o registro de auditoria sem conteúdo pessoal.
 */
export const ARCHIVABLE_ENTITIES = [
  "lesson",
  "module",
  "activity",
  "attendance",
  "external_attendance",
  "offer_attendance",
  "grade",
] as const;

export type ArchivableEntity = (typeof ARCHIVABLE_ENTITIES)[number];
export type LifecycleAction = "archive" | "restore" | "permanent_delete";

const LIFECYCLE_ACTIONS = ["archive", "restore", "permanent_delete"] as const;

export function isArchivableEntity(value: unknown): value is ArchivableEntity {
  return typeof value === "string" && (ARCHIVABLE_ENTITIES as readonly string[]).includes(value);
}

export async function getArchivedIds(entity: ArchivableEntity): Promise<Set<number>> {
  const rows = await db
    .select({
      action: adminActivityLogs.action,
      targetIds: adminActivityLogs.targetIds,
    })
    .from(adminActivityLogs)
    .where(
      and(
        eq(adminActivityLogs.targetType, entity),
        inArray(adminActivityLogs.action, [...LIFECYCLE_ACTIONS]),
      ),
    )
    .orderBy(desc(adminActivityLogs.createdAt), desc(adminActivityLogs.id));

  const latest = new Map<number, string>();
  for (const row of rows) {
    const id = Number(row.targetIds);
    if (Number.isInteger(id) && id > 0 && !latest.has(id)) latest.set(id, row.action);
  }
  return new Set([...latest.entries()].filter(([, action]) => action === "archive").map(([id]) => id));
}

export async function isArchived(entity: ArchivableEntity, id: number): Promise<boolean> {
  return (await getArchivedIds(entity)).has(id);
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function recordLifecycle(
  tx: Tx,
  input: {
    actorId?: number | null;
    actorEmail?: string | null;
    actorName?: string | null;
    action: LifecycleAction;
    entity: string;
    id: number;
    details: string;
  },
) {
  await tx.insert(adminActivityLogs).values({
    userId: input.actorId ?? null,
    userEmail: input.actorEmail ?? null,
    userName: input.actorName ?? null,
    action: input.action,
    targetType: input.entity,
    targetIds: String(input.id),
    details: input.details,
  });
}

export const PERMANENT_DELETE_CONFIRMATION = "EXCLUIR";

export function hasStrongConfirmation(value: unknown): boolean {
  return value === PERMANENT_DELETE_CONFIRMATION;
}

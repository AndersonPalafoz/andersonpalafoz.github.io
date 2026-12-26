import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  DEFAULT_EXCUSED_ATTENDANCE_POLICY,
  normalizeExcusedAttendancePolicy,
  type ExcusedAttendancePolicy,
} from "@/lib/attendance-rule";

/**
 * Política da falta justificada por curso/turma.
 *
 * A coluna `excused_attendance_policy` entra pela migração
 * 0101_justificada_configuravel.sql. Este acesso é tolerante de propósito:
 * o código pode ir ao ar antes da migração ser aplicada em produção —
 * leitura cai no padrão ("absence", justificada conta como falta) e gravar
 * uma troca responde que a migração está pendente, sem fingir que salvou.
 * Nenhuma DDL roda daqui: aplicar migração é aprovação específica.
 */
export type AttendancePolicyEntity = "course" | "offer" | "externalClass";

const TABLES: Record<AttendancePolicyEntity, string> = {
  course: "courses",
  offer: "course_offers",
  externalClass: "external_classes",
};

function isMissingColumn(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /excused_attendance_policy/.test(message) && /(does not exist|undefined column|42703)/i.test(message);
}

export async function getExcusedAttendancePolicy(
  entity: AttendancePolicyEntity,
  id: number | null | undefined,
): Promise<ExcusedAttendancePolicy> {
  if (!id || !Number.isInteger(id) || id <= 0) return DEFAULT_EXCUSED_ATTENDANCE_POLICY;
  const map = await getExcusedAttendancePolicies(entity, [id]);
  return map.get(id) ?? DEFAULT_EXCUSED_ATTENDANCE_POLICY;
}

export async function getExcusedAttendancePolicies(
  entity: AttendancePolicyEntity,
  ids: Array<number | null | undefined>,
): Promise<Map<number, ExcusedAttendancePolicy>> {
  const unique = [...new Set(ids.filter((id): id is number => Number.isInteger(id) && (id as number) > 0))];
  const result = new Map<number, ExcusedAttendancePolicy>();
  if (!unique.length) return result;
  try {
    const rows = await db.execute(sql`
      select id, excused_attendance_policy as policy
      from ${sql.raw(TABLES[entity])}
      where id in (${sql.join(unique.map((id) => sql`${id}`), sql`, `)})
    `) as unknown as Array<{ id: number; policy: string | null }>;
    for (const row of rows) if (row.policy) result.set(Number(row.id), normalizeExcusedAttendancePolicy(row.policy));
  } catch (error) {
    if (!isMissingColumn(error)) console.error("Erro ao ler política de justificada:", error);
    // Migração pendente ou falha de leitura: padrão vigente, sem quebrar relatório.
  }
  return result;
}

/** Turma manda; sem turma, vale a política do curso; sem nenhuma, o padrão. */
export async function resolveExcusedAttendancePolicy(input: {
  offerId?: number | null;
  externalClassId?: number | null;
  courseId?: number | null;
}): Promise<ExcusedAttendancePolicy> {
  if (input.offerId) return getExcusedAttendancePolicy("offer", input.offerId);
  if (input.externalClassId) return getExcusedAttendancePolicy("externalClass", input.externalClassId);
  if (input.courseId) return getExcusedAttendancePolicy("course", input.courseId);
  return DEFAULT_EXCUSED_ATTENDANCE_POLICY;
}

export type SaveExcusedPolicyResult =
  | { saved: true }
  | { saved: false; reason: "migration-pending" | "not-found" | "error" };

export async function setExcusedAttendancePolicy(
  entity: AttendancePolicyEntity,
  id: number,
  policy: ExcusedAttendancePolicy | null,
): Promise<SaveExcusedPolicyResult> {
  // No-op quando o valor pedido já vale: formulários enviam o padrão e
  // criar/editar não pode falhar antes da migração. Turma interna com
  // NULL herda do curso, então "absence" explícito nela precisa gravar.
  const current = (await getExcusedAttendancePolicies(entity, [id])).get(id) ?? null;
  if (policy === current) return { saved: true };
  if (policy === DEFAULT_EXCUSED_ATTENDANCE_POLICY && current === null && entity !== "offer") {
    return { saved: true };
  }
  try {
    const rows = await db.execute(sql`
      update ${sql.raw(TABLES[entity])}
      set excused_attendance_policy = ${policy}
      where id = ${id}
      returning id
    `) as unknown as Array<{ id: number }>;
    return rows.length ? { saved: true } : { saved: false, reason: "not-found" };
  } catch (error) {
    if (isMissingColumn(error)) return { saved: false, reason: "migration-pending" };
    console.error("Erro ao gravar política de justificada:", error);
    return { saved: false, reason: "error" };
  }
}

export const EXCUSED_POLICY_MIGRATION_PENDING_MESSAGE =
  "A regra da justificada ainda não pode ser trocada: falta aplicar a migração 0101 no banco de produção. O padrão atual (justificada conta como falta) continua valendo.";

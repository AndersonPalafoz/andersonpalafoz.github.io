import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { courseContextAssignments, manualPayments } from "@/drizzle/schema";
import { isCourseContextId, type CourseContextId } from "@/lib/course-contexts";

/**
 * Contexto explícito + pagamento manual (Pix) no servidor.
 *
 * As tabelas são novas e separadas: nenhuma consulta antiga depende delas.
 * A migração 0090 cria as tabelas; `ensureCourseContextPixSchema` repete o
 * mesmo DDL idempotente (só aditivo, IF NOT EXISTS) uma vez por processo,
 * porque migração de arquivo já ficou sem aplicar em produção e quebrou
 * tela (materiais salvos). Se o banco recusar DDL, a leitura degrada para
 * o fallback pelo nome e a gravação de Pix responde erro claro em pt-BR —
 * nunca quebra a ficha inteira.
 */

export type ContextEntityType = "course" | "offer" | "external_class";

const DDL = [
  `CREATE TABLE IF NOT EXISTS "course_context_assignments" (
    "id" serial PRIMARY KEY,
    "entity_type" varchar(24) NOT NULL,
    "entity_id" integer NOT NULL,
    "context_id" varchar(40) NOT NULL,
    "updated_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "course_context_assignments_entity_unique"
    ON "course_context_assignments" ("entity_type", "entity_id")`,
  `CREATE TABLE IF NOT EXISTS "manual_payments" (
    "id" serial PRIMARY KEY,
    "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
    "course_offer_student_id" integer REFERENCES "course_offer_students"("id") ON DELETE SET NULL,
    "external_student_id" integer REFERENCES "external_students"("id") ON DELETE SET NULL,
    "course_id" integer REFERENCES "courses"("id") ON DELETE SET NULL,
    "offer_id" integer REFERENCES "course_offers"("id") ON DELETE SET NULL,
    "external_class_id" integer REFERENCES "external_classes"("id") ON DELETE SET NULL,
    "context_id" varchar(40) NOT NULL,
    "method" varchar(24) DEFAULT 'pix' NOT NULL,
    "amount" numeric(10, 2) NOT NULL,
    "paid_at" timestamp NOT NULL,
    "note" text,
    "recorded_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
    "voided_at" timestamp,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "manual_payments_user_idx" ON "manual_payments" ("user_id")`,
  `CREATE INDEX IF NOT EXISTS "manual_payments_offer_idx" ON "manual_payments" ("offer_id")`,
  `CREATE INDEX IF NOT EXISTS "manual_payments_course_idx" ON "manual_payments" ("course_id")`,
];

let ensurePromise: Promise<boolean> | null = null;

export function ensureCourseContextPixSchema(): Promise<boolean> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        for (const statement of DDL) await db.execute(sql.raw(statement));
        return true;
      } catch (error) {
        console.error("Não foi possível garantir tabelas de contexto/Pix:", error);
        ensurePromise = null; // permite tentar de novo na próxima requisição
        return false;
      }
    })();
  }
  return ensurePromise;
}

export type ContextAssignmentMap = Map<string, CourseContextId>;

export function contextAssignmentKey(entityType: ContextEntityType, entityId: number): string {
  return `${entityType}-${entityId}`;
}

/** Mapa de contextos explícitos; vazio (fallback pelo nome) se indisponível. */
export async function loadContextAssignments(): Promise<ContextAssignmentMap> {
  const map: ContextAssignmentMap = new Map();
  try {
    await ensureCourseContextPixSchema();
    const rows = await db.query.courseContextAssignments.findMany();
    for (const row of rows) {
      if (isCourseContextId(row.contextId)) {
        map.set(contextAssignmentKey(row.entityType as ContextEntityType, row.entityId), row.contextId);
      }
    }
  } catch (error) {
    console.error("Contextos explícitos indisponíveis; usando classificação pelo nome:", error);
  }
  return map;
}

export function explicitContextId(
  assignments: ContextAssignmentMap,
  ...entities: Array<[ContextEntityType, number | null | undefined]>
): CourseContextId | null {
  for (const [entityType, entityId] of entities) {
    if (!entityId) continue;
    const found = assignments.get(contextAssignmentKey(entityType, entityId));
    if (found) return found;
  }
  return null;
}

/** Grava/limpa o contexto explícito. contextId null volta ao fallback pelo nome. */
export async function setContextAssignment(input: {
  entityType: ContextEntityType;
  entityId: number;
  contextId: CourseContextId | null;
  updatedBy: number | null;
}): Promise<boolean> {
  const ready = await ensureCourseContextPixSchema();
  if (!ready) return false;
  try {
    if (!input.contextId) {
      await db.execute(sql`
        DELETE FROM "course_context_assignments"
        WHERE "entity_type" = ${input.entityType} AND "entity_id" = ${input.entityId}
      `);
      return true;
    }
    await db
      .insert(courseContextAssignments)
      .values({
        entityType: input.entityType,
        entityId: input.entityId,
        contextId: input.contextId,
        updatedBy: input.updatedBy,
      })
      .onConflictDoUpdate({
        target: [courseContextAssignments.entityType, courseContextAssignments.entityId],
        set: { contextId: input.contextId, updatedBy: input.updatedBy, updatedAt: new Date() },
      });
    return true;
  } catch (error) {
    console.error("Falha ao gravar contexto explícito:", error);
    return false;
  }
}

export interface ManualPaymentRecord {
  id: number;
  userId: number | null;
  courseOfferStudentId: number | null;
  externalStudentId: number | null;
  courseId: number | null;
  offerId: number | null;
  externalClassId: number | null;
  contextId: string;
  method: string;
  amount: string;
  paidAt: Date;
  note: string | null;
}

/** Pagamentos manuais vigentes; [] se a tabela ainda não existir. */
export async function loadManualPayments(): Promise<ManualPaymentRecord[]> {
  try {
    await ensureCourseContextPixSchema();
    const rows = await db.query.manualPayments.findMany();
    return rows
      .filter((row) => !row.voidedAt)
      .map((row) => ({
        id: row.id,
        userId: row.userId,
        courseOfferStudentId: row.courseOfferStudentId,
        externalStudentId: row.externalStudentId,
        courseId: row.courseId,
        offerId: row.offerId,
        externalClassId: row.externalClassId,
        contextId: row.contextId,
        method: row.method,
        amount: String(row.amount),
        paidAt: row.paidAt,
        note: row.note,
      }));
  } catch (error) {
    console.error("Pagamentos manuais indisponíveis:", error);
    return [];
  }
}

export async function recordManualPayment(input: {
  userId: number | null;
  courseOfferStudentId: number | null;
  externalStudentId: number | null;
  courseId: number | null;
  offerId: number | null;
  externalClassId: number | null;
  contextId: CourseContextId;
  amount: number;
  paidAt: Date;
  note: string | null;
  recordedBy: number;
}): Promise<number | null> {
  const ready = await ensureCourseContextPixSchema();
  if (!ready) return null;
  try {
    const [inserted] = await db
      .insert(manualPayments)
      .values({
        userId: input.userId,
        courseOfferStudentId: input.courseOfferStudentId,
        externalStudentId: input.externalStudentId,
        courseId: input.courseId,
        offerId: input.offerId,
        externalClassId: input.externalClassId,
        contextId: input.contextId,
        method: "pix",
        amount: input.amount.toFixed(2),
        paidAt: input.paidAt,
        note: input.note,
        recordedBy: input.recordedBy,
      })
      .returning({ id: manualPayments.id });
    return inserted?.id ?? null;
  } catch (error) {
    console.error("Falha ao registrar pagamento manual:", error);
    return null;
  }
}

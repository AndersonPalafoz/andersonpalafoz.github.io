import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { courses, enrollments, users } from "@/drizzle/schema";
import { formatBrl } from "@/lib/contracts";

export type ContractCopyRow = {
  enrollmentId: number;
  ownerId: number;
  studentName: string;
  courseId: number;
  courseTitle: string;
  courseLevel: string | null;
  modality: string | null;
  enrolledAt: Date;
  status: string;
  priceReference: string;
  copyNumber: string;
};

const STATUS_LABELS: Record<string, string> = {
  active: "Ativa",
  completed: "Concluída",
  cancelled: "Cancelada",
  paused: "Pausada",
};

function toRow(row: {
  enrollmentId: number;
  ownerId: number;
  studentName: string | null;
  courseId: number;
  courseTitle: string;
  courseLevel: string | null;
  modality: string | null;
  enrolledAt: Date;
  status: string;
  isFree: boolean;
  price: string | null;
}): ContractCopyRow {
  return {
    enrollmentId: row.enrollmentId,
    ownerId: row.ownerId,
    studentName: row.studentName?.trim() || "Aluno(a)",
    courseId: row.courseId,
    courseTitle: row.courseTitle,
    courseLevel: row.courseLevel,
    modality: row.modality,
    enrolledAt: row.enrolledAt,
    status: STATUS_LABELS[row.status] ?? row.status,
    priceReference: row.isFree ? "Gratuito" : formatBrl(row.price),
    copyNumber: `AP-${row.enrollmentId}`,
  };
}

const selection = {
  enrollmentId: enrollments.id,
  ownerId: enrollments.userId,
  studentName: users.name,
  courseId: courses.id,
  courseTitle: courses.title,
  courseLevel: courses.level,
  modality: courses.modality,
  enrolledAt: enrollments.enrolledAt,
  status: enrollments.status,
  isFree: courses.isFree,
  price: courses.price,
};

/** Cópias do próprio aluno (uma por matrícula/curso). */
export async function listStudentContractCopies(userId: number): Promise<ContractCopyRow[]> {
  const rows = await db
    .select(selection)
    .from(enrollments)
    .innerJoin(courses, eq(enrollments.courseId, courses.id))
    .innerJoin(users, eq(enrollments.userId, users.id))
    .where(eq(enrollments.userId, userId))
    .orderBy(desc(enrollments.enrolledAt));
  return rows.map(toRow);
}

/**
 * Cópias dos cursos gerenciados pelo professor (vínculo explícito via
 * oferta) + as próprias, se ele também for aluno. Sem curso gerenciado,
 * só as próprias — fail closed, nunca a lista global.
 */
export async function listManagedContractCopies(
  teacherId: number,
  managedCourseIds: readonly number[],
  limit = 300,
): Promise<ContractCopyRow[]> {
  const courseIds = [...new Set(managedCourseIds.filter((id) => Number.isInteger(id) && id > 0))];
  const rows = await db
    .select(selection)
    .from(enrollments)
    .innerJoin(courses, eq(enrollments.courseId, courses.id))
    .innerJoin(users, eq(enrollments.userId, users.id))
    .where(
      courseIds.length > 0
        ? inArray(enrollments.courseId, courseIds)
        : eq(enrollments.userId, teacherId),
    )
    .orderBy(desc(enrollments.enrolledAt))
    .limit(limit);
  const managed = rows.map(toRow);
  if (courseIds.length === 0) return managed;
  const own = await listStudentContractCopies(teacherId);
  const seen = new Set(managed.map((copy) => copy.enrollmentId));
  return [...managed, ...own.filter((copy) => !seen.has(copy.enrollmentId))];
}

/** Todas as cópias (SÓ admin/superadmin). Limite defensivo de leitura. */
export async function listAllContractCopies(limit = 300): Promise<ContractCopyRow[]> {
  const rows = await db
    .select(selection)
    .from(enrollments)
    .innerJoin(courses, eq(enrollments.courseId, courses.id))
    .innerJoin(users, eq(enrollments.userId, users.id))
    .orderBy(desc(enrollments.enrolledAt))
    .limit(limit);
  return rows.map(toRow);
}

export async function getContractCopy(enrollmentId: number): Promise<ContractCopyRow | null> {
  const rows = await db
    .select(selection)
    .from(enrollments)
    .innerJoin(courses, eq(enrollments.courseId, courses.id))
    .innerJoin(users, eq(enrollments.userId, users.id))
    .where(eq(enrollments.id, enrollmentId))
    .limit(1);
  return rows[0] ? toRow(rows[0]) : null;
}

/** Modelo de cláusulas pela modalidade do curso. */
export function templateKeyForModality(modality: string | null | undefined): string {
  const value = (modality ?? "").toLowerCase();
  if (value.includes("turma") || value.includes("grupo") || value.includes("group")) {
    return "turma-online";
  }
  if (value.includes("presencial") || value.includes("in-person")) return "presencial";
  return "individual-online";
}

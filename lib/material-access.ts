import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  courseOffers,
  courseOfferStudents,
  coursePurchases,
  courses,
  enrollments,
  manualAccessGrants,
  materials,
} from "@/drizzle/schema";
import { hasCourseEnrollmentAccess, type CourseAccessUser } from "@/lib/course-access";

export type MaterialAccessMaterial = {
  id: number;
  isPublic?: boolean | null;
  courseId?: number | null;
  instructorId?: number | null;
  deletedAt?: Date | null;
};

function isPrivileged(user: CourseAccessUser): boolean {
  return Boolean(
    user &&
      !user.deletedAt &&
      user.approvalStatus === "approved" &&
      (user.role === "admin" || user.role === "super_admin" || user.role === "professor"),
  );
}

/**
 * Um material só é acessível quando é público ou quando existe um vínculo
 * verificável: liberação manual do material/curso ou acesso real ao curso.
 * A URL do arquivo nunca deve ser enviada antes desta checagem.
 */
export async function hasMaterialAccess(
  user: CourseAccessUser,
  material: MaterialAccessMaterial | null | undefined,
): Promise<boolean> {
  if (!material || material.deletedAt) return false;
  if (material.isPublic) return true;
  if (!user || user.deletedAt || user.approvalStatus !== "approved") return false;
  if (isPrivileged(user)) return true;
  if (material.instructorId === user.id) return true;

  const manualGrant = await db.query.manualAccessGrants.findFirst({
    where: and(
      eq(manualAccessGrants.userId, user.id),
      or(
        eq(manualAccessGrants.materialId, material.id),
        material.courseId ? eq(manualAccessGrants.courseId, material.courseId) : undefined,
      ),
    ),
  });
  if (manualGrant) return true;
  if (!material.courseId) return false;

  const course = await db.query.courses.findFirst({
    where: and(eq(courses.id, material.courseId), isNull(courses.deletedAt)),
  });
  return hasCourseEnrollmentAccess(user, course);
}

/** IDs de cursos aos quais o usuário tem vínculo, para filtrar listagens. */
export async function getAccessibleCourseIds(user: CourseAccessUser): Promise<number[]> {
  if (!user || user.deletedAt || user.approvalStatus !== "approved") return [];

  const [enrollmentRows, purchaseRows, grantRows, offerRows] = await Promise.all([
    db
      .select({ courseId: enrollments.courseId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.userId, user.id),
          inArray(enrollments.status, ["active", "completed"]),
        ),
      ),
    db
      .select({ courseId: coursePurchases.courseId, fulfilledAt: coursePurchases.fulfilledAt })
      .from(coursePurchases)
      .where(eq(coursePurchases.userId, user.id)),
    db
      .select({ courseId: manualAccessGrants.courseId })
      .from(manualAccessGrants)
      .where(eq(manualAccessGrants.userId, user.id)),
    db
      .select({ courseId: courseOffers.courseId, status: courseOfferStudents.status })
      .from(courseOfferStudents)
      .innerJoin(courseOffers, eq(courseOfferStudents.offerId, courseOffers.id))
      .where(and(eq(courseOfferStudents.userId, user.id), isNull(courseOffers.deletedAt))),
  ]);

  return Array.from(
    new Set(
      [
        ...enrollmentRows.map((row) => row.courseId),
        ...purchaseRows.filter((row) => row.fulfilledAt).map((row) => row.courseId),
        ...grantRows.map((row) => row.courseId),
        ...offerRows.filter((row) => row.status !== "cancelled").map((row) => row.courseId),
      ].filter((id): id is number => id !== null && Number.isInteger(id) && id > 0),
    ),
  );
}

/** IDs de materiais liberados manualmente para o usuário. */
export async function getManuallyGrantedMaterialIds(user: CourseAccessUser): Promise<number[]> {
  if (!user || user.deletedAt || user.approvalStatus !== "approved") return [];
  const rows = await db
    .select({ materialId: manualAccessGrants.materialId })
    .from(manualAccessGrants)
    .where(eq(manualAccessGrants.userId, user.id));
  return rows
    .map((row) => row.materialId)
    .filter((id): id is number => id !== null && Number.isInteger(id) && id > 0);
}

export function materialAccessWhere(user: CourseAccessUser, courseIds: number[], materialIds: number[]) {
  if (isPrivileged(user)) return isNull(materials.deletedAt);
  const conditions = [eq(materials.isPublic, true)];
  if (courseIds.length > 0) conditions.push(inArray(materials.courseId, courseIds));
  if (materialIds.length > 0) conditions.push(inArray(materials.id, materialIds));
  if (user && !user.deletedAt && user.approvalStatus === "approved") {
    conditions.push(eq(materials.instructorId, user.id));
  }
  return and(isNull(materials.deletedAt), or(...conditions));
}

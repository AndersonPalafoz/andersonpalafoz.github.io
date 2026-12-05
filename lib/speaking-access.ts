import { and, eq, exists, isNull, ne, or, sql } from "drizzle-orm";
import { activities, courseOffers, courseOfferTeacherAssignments, courses, userActivityProgress, users } from "@/drizzle/schema";
import { db } from "@/lib/db";

export function speakingAccessScope(userId: number, isAdministrator: boolean) {
  const activeActor = exists(db.select({ id: users.id }).from(users).where(and(
    eq(users.id, userId),
    eq(users.role, isAdministrator ? "admin" : "professor"),
    eq(users.approvalStatus, "approved"),
    isNull(users.deletedAt),
  )));
  if (isAdministrator) return activeActor;

  const assignedOffer = exists(db.select({ id: courseOffers.id }).from(courseOffers).where(and(
    eq(courseOffers.id, activities.offerId),
    or(eq(courseOffers.ownerTeacherId, userId), exists(db.select({ id: courseOfferTeacherAssignments.id }).from(courseOfferTeacherAssignments).where(and(
      eq(courseOfferTeacherAssignments.offerId, courseOffers.id),
      eq(courseOfferTeacherAssignments.teacherId, userId),
    )))),
  )));
  const legacyCourse = exists(db.select({ id: courses.id }).from(courses)
    .innerJoin(users, eq(users.id, userId))
    .where(and(
      eq(courses.id, activities.courseId),
      ne(sql`trim(${courses.instructor})`, ""),
      or(eq(sql`lower(${courses.instructor})`, sql`lower(${users.name})`), eq(sql`lower(${courses.instructor})`, sql`lower(${users.email})`)),
    )));
  const assignedActivity = exists(db.select({ id: activities.id }).from(activities).where(and(
    eq(activities.id, userActivityProgress.activityId),
    or(assignedOffer, and(isNull(activities.offerId), legacyCourse)),
  )));
  return and(activeActor, assignedActivity);
}

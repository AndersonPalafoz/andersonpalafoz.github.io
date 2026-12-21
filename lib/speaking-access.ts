import { and, eq, exists, isNull, or, sql } from "drizzle-orm";
import { activities, courseOffers, courseOfferStudents, courseOfferTeacherAssignments, userActivityProgress, users } from "@/drizzle/schema";
import { db } from "@/lib/db";

export function speakingAccessScope(userId: number, isAdministrator: boolean) {
  const activeActor = exists(db.select({ id: users.id }).from(users).where(and(
    eq(users.id, userId),
    isAdministrator ? sql`${users.role} in ('admin', 'super_admin')` : eq(users.role, "professor"),
    eq(users.approvalStatus, "approved"),
    isNull(users.deletedAt),
  )));
  if (isAdministrator) return activeActor;

  const assignedOffer = exists(db.select({ id: courseOffers.id }).from(courseOffers).where(and(
    eq(courseOffers.id, activities.offerId),
    isNull(courseOffers.deletedAt),
    exists(db.select({ id: courseOfferStudents.id }).from(courseOfferStudents).where(and(
      eq(courseOfferStudents.offerId, courseOffers.id),
      eq(courseOfferStudents.userId, userActivityProgress.userId),
    ))),
    or(eq(courseOffers.ownerTeacherId, userId), exists(db.select({ id: courseOfferTeacherAssignments.id }).from(courseOfferTeacherAssignments).where(and(
      eq(courseOfferTeacherAssignments.offerId, courseOffers.id),
      eq(courseOfferTeacherAssignments.teacherId, userId),
    )))),
  )));
  const assignedActivity = exists(db.select({ id: activities.id }).from(activities).where(and(
    eq(activities.id, userActivityProgress.activityId),
    assignedOffer,
  )));
  return and(activeActor, assignedActivity);
}

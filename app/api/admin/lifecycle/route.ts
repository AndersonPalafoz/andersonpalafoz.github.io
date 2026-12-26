import { NextRequest, NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import {
  activities,
  attendances,
  classSessions,
  courseOfferAttendance,
  courseOfferStudents,
  courseOfferTeacherAssignments,
  courseOffers,
  courseSessions,
  externalClassAttendance,
  externalClassGrades,
  externalClassMaterials,
  externalClassTeacherAssignments,
  externalClasses,
  externalStudents,
  gradeReviewRequests,
  lessonNotes,
  lessonProgress,
  lessons,
  materials,
  modules,
  speakingAttempts,
  userActivityProgress,
  writingAttempts,
} from "@/drizzle/schema";
import {
  canManageCourse,
  canManageCourseOffer,
  canManageExternalClass,
  requireTeacherOrAdmin,
  type AdminAuthSession,
} from "@/lib/admin-auth";
import { db } from "@/lib/db";
import {
  hasStrongConfirmation,
  isArchivableEntity,
  isArchived,
  recordLifecycle,
  type LifecycleAction,
} from "@/lib/lifecycle-archive";
import { isAdminRole, isSuperadmin, type StoredRole } from "@/lib/role-capabilities";
import { readLimitedJsonObject } from "@/lib/api-body";

const ENTITIES = [
  "lesson",
  "module",
  "activity",
  "attendance",
  "external_attendance",
  "offer_attendance",
  "grade",
  "offer",
  "external_class",
] as const;
type Entity = (typeof ENTITIES)[number];

function isEntity(value: unknown): value is Entity {
  return typeof value === "string" && (ENTITIES as readonly string[]).includes(value);
}

async function authorize(session: AdminAuthSession, entity: Entity, id: number) {
  if (isAdminRole(session.user.role)) return true;
  switch (entity) {
    case "lesson": {
      const [row] = await db
        .select({ courseId: modules.courseId })
        .from(lessons)
        .innerJoin(modules, eq(lessons.moduleId, modules.id))
        .where(eq(lessons.id, id))
        .limit(1);
      return row ? canManageCourse(session, row.courseId) : false;
    }
    case "module": {
      const row = await db.query.modules.findFirst({ where: eq(modules.id, id), columns: { courseId: true } });
      return row ? canManageCourse(session, row.courseId) : false;
    }
    case "activity": {
      const row = await db.query.activities.findFirst({ where: eq(activities.id, id), columns: { courseId: true } });
      return row ? canManageCourse(session, row.courseId) : false;
    }
    case "attendance": {
      const [row] = await db
        .select({ offerId: classSessions.offerId, courseId: classSessions.courseId, teacherId: classSessions.teacherId })
        .from(attendances)
        .innerJoin(classSessions, eq(attendances.sessionId, classSessions.id))
        .where(eq(attendances.id, id))
        .limit(1);
      if (!row) return false;
      if (row.teacherId === session.user.id) return true;
      if (row.offerId) return canManageCourseOffer(session, row.offerId);
      return row.courseId ? canManageCourse(session, row.courseId) : false;
    }
    case "external_attendance": {
      const row = await db.query.externalClassAttendance.findFirst({
        where: eq(externalClassAttendance.id, id),
        columns: { externalClassId: true },
      });
      return row ? canManageExternalClass(session, row.externalClassId) : false;
    }
    case "offer_attendance": {
      const row = await db.query.courseOfferAttendance.findFirst({
        where: eq(courseOfferAttendance.id, id),
        columns: { offerId: true },
      });
      return row ? canManageCourseOffer(session, row.offerId) : false;
    }
    case "grade": {
      const row = await db.query.externalClassGrades.findFirst({
        where: eq(externalClassGrades.id, id),
        columns: { externalClassId: true },
      });
      return row ? canManageExternalClass(session, row.externalClassId) : false;
    }
    case "offer": {
      if (await canManageCourseOffer(session, id)) return true;
      const row = await db.query.courseOffers.findFirst({ where: eq(courseOffers.id, id), columns: { ownerTeacherId: true } });
      return row?.ownerTeacherId === session.user.id;
    }
    case "external_class": {
      if (await canManageExternalClass(session, id)) return true;
      const row = await db.query.externalClasses.findFirst({ where: eq(externalClasses.id, id), columns: { teacherId: true } });
      return row?.teacherId === session.user.id;
    }
  }
}

async function existsAndArchived(entity: Entity, id: number) {
  if (isArchivableEntity(entity)) {
    const table = {
      lesson: lessons,
      module: modules,
      activity: activities,
      attendance: attendances,
      external_attendance: externalClassAttendance,
      offer_attendance: courseOfferAttendance,
      grade: externalClassGrades,
    }[entity];
    const [row] = await db.select({ id: table.id }).from(table).where(eq(table.id, id)).limit(1);
    return { exists: Boolean(row), archived: row ? await isArchived(entity, id) : false };
  }
  if (entity === "offer") {
    const row = await db.query.courseOffers.findFirst({ where: eq(courseOffers.id, id), columns: { deletedAt: true } });
    return { exists: Boolean(row), archived: Boolean(row?.deletedAt) };
  }
  const row = await db.query.externalClasses.findFirst({
    where: eq(externalClasses.id, id),
    columns: { deletedAt: true },
  });
  return { exists: Boolean(row), archived: Boolean(row?.deletedAt) };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function deleteLessonCascade(tx: Tx, lessonId: number) {
  await tx.delete(lessonProgress).where(eq(lessonProgress.lessonId, lessonId));
  await tx.delete(lessonNotes).where(eq(lessonNotes.lessonId, lessonId));
  // Material e atividade podem existir sem a aula: desvincula, sem órfão.
  await tx.update(materials).set({ lessonId: null }).where(eq(materials.lessonId, lessonId));
  await tx.update(activities).set({ lessonId: null }).where(eq(activities.lessonId, lessonId));
  await tx.update(courseSessions).set({ lessonId: null }).where(eq(courseSessions.lessonId, lessonId));
  await tx.delete(lessons).where(eq(lessons.id, lessonId));
}

async function permanentDelete(tx: Tx, entity: Entity, id: number) {
  switch (entity) {
    case "lesson":
      await deleteLessonCascade(tx, id);
      return;
    case "module": {
      const rows = await tx.select({ id: lessons.id }).from(lessons).where(eq(lessons.moduleId, id));
      for (const row of rows) await deleteLessonCascade(tx, row.id);
      await tx.update(courseSessions).set({ moduleId: null }).where(eq(courseSessions.moduleId, id));
      await tx.delete(modules).where(eq(modules.id, id));
      return;
    }
    case "activity":
      await tx.delete(userActivityProgress).where(eq(userActivityProgress.activityId, id));
      await tx.delete(speakingAttempts).where(eq(speakingAttempts.activityId, id));
      await tx.delete(writingAttempts).where(eq(writingAttempts.activityId, id));
      await tx.delete(activities).where(eq(activities.id, id));
      return;
    case "attendance":
      await tx.delete(attendances).where(eq(attendances.id, id));
      return;
    case "external_attendance":
      await tx.delete(externalClassAttendance).where(eq(externalClassAttendance.id, id));
      return;
    case "offer_attendance":
      await tx.delete(courseOfferAttendance).where(eq(courseOfferAttendance.id, id));
      return;
    case "grade":
      await tx.delete(gradeReviewRequests).where(eq(gradeReviewRequests.gradeId, id));
      await tx.delete(externalClassGrades).where(eq(externalClassGrades.id, id));
      return;
    case "offer": {
      const sessions = await tx.select({ id: classSessions.id }).from(classSessions).where(eq(classSessions.offerId, id));
      if (sessions.length) {
        await tx.delete(attendances).where(inArray(attendances.sessionId, sessions.map((row) => row.id)));
        await tx.delete(classSessions).where(eq(classSessions.offerId, id));
      }
      await tx.delete(courseOfferAttendance).where(eq(courseOfferAttendance.offerId, id));
      await tx.delete(courseOfferStudents).where(eq(courseOfferStudents.offerId, id));
      await tx.delete(courseOfferTeacherAssignments).where(eq(courseOfferTeacherAssignments.offerId, id));
      await tx.update(activities).set({ offerId: null }).where(eq(activities.offerId, id));
      await tx.update(externalClassAttendance).set({ offerId: null }).where(eq(externalClassAttendance.offerId, id));
      await tx.update(externalClassGrades).set({ offerId: null }).where(eq(externalClassGrades.offerId, id));
      await tx.delete(courseOffers).where(eq(courseOffers.id, id));
      return;
    }
    case "external_class": {
      const grades = await tx
        .select({ id: externalClassGrades.id })
        .from(externalClassGrades)
        .where(eq(externalClassGrades.externalClassId, id));
      if (grades.length) {
        await tx.delete(gradeReviewRequests).where(inArray(gradeReviewRequests.gradeId, grades.map((row) => row.id)));
      }
      await tx.delete(externalClassGrades).where(eq(externalClassGrades.externalClassId, id));
      await tx.delete(externalClassAttendance).where(eq(externalClassAttendance.externalClassId, id));
      await tx.delete(externalClassMaterials).where(eq(externalClassMaterials.externalClassId, id));
      await tx.delete(externalStudents).where(eq(externalStudents.externalClassId, id));
      await tx.delete(externalClassTeacherAssignments).where(eq(externalClassTeacherAssignments.externalClassId, id));
      await tx.update(courseOffers).set({ sourceExternalClassId: null }).where(eq(courseOffers.sourceExternalClassId, id));
      await tx.delete(externalClasses).where(eq(externalClasses.id, id));
      return;
    }
  }
}

export async function POST(request: NextRequest) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const parsedBody = await readLimitedJsonObject(request, 4096);
  if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  const body = parsedBody.value as {
    entity?: unknown;
    id?: unknown;
    action?: unknown;
    confirmText?: unknown;
  };
  const entity = body?.entity;
  const id = Number(body?.id);
  const action = body?.action;
  if (!isEntity(entity) || !Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Entidade ou ID inválido." }, { status: 400 });
  }
  if (action !== "archive" && action !== "restore" && action !== "permanent_delete") {
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  }
  const lifecycleAction = action as LifecycleAction;

  const state = await existsAndArchived(entity, id);
  if (!state.exists) return NextResponse.json({ error: "Registro não encontrado." }, { status: 404 });
  if (!(await authorize(session, entity, id))) {
    return NextResponse.json({ error: "Acesso negado a este registro." }, { status: 403 });
  }
  if (lifecycleAction === "archive" && state.archived) {
    return NextResponse.json({ error: "Este registro já está arquivado." }, { status: 409 });
  }
  if (lifecycleAction === "restore" && !state.archived) {
    return NextResponse.json({ error: "Este registro não está arquivado." }, { status: 409 });
  }
  if (lifecycleAction === "permanent_delete") {
    if (!state.archived) {
      return NextResponse.json(
        { error: "Arquive primeiro. A exclusão definitiva só sai do arquivado." },
        { status: 409 },
      );
    }
    if (!isSuperadmin({ email: session.user.email, role: session.user.role as StoredRole })) {
      return NextResponse.json(
        { error: "A exclusão definitiva do banco é exclusiva do superadministrador." },
        { status: 403 },
      );
    }
    if (!hasStrongConfirmation(body?.confirmText)) {
      return NextResponse.json(
        { error: "Digite EXCLUIR para confirmar a exclusão definitiva do banco." },
        { status: 400 },
      );
    }
  }

  await db.transaction(async (tx) => {
    if (lifecycleAction === "permanent_delete") {
      await permanentDelete(tx, entity, id);
    } else if (entity === "offer") {
      await tx
        .update(courseOffers)
        .set({
          deletedAt: lifecycleAction === "archive" ? new Date() : null,
          status: lifecycleAction === "archive" ? "archived" : "draft",
          updatedAt: new Date(),
        })
        .where(eq(courseOffers.id, id));
    } else if (entity === "external_class") {
      await tx
        .update(externalClasses)
        .set({ deletedAt: lifecycleAction === "archive" ? new Date() : null, updatedAt: new Date() })
        .where(eq(externalClasses.id, id));
    }
    await recordLifecycle(tx, {
      actorId: session.user.id,
      actorEmail: session.user.email,
      actorName: session.user.name,
      action: lifecycleAction,
      entity,
      id,
      details:
        lifecycleAction === "permanent_delete"
          ? `${entity} ${id} excluído definitivamente do banco, com dependentes em cascata.`
          : `${entity} ${id} ${lifecycleAction === "archive" ? "arquivado" : "restaurado"}.`,
    });
  });

  return NextResponse.json({
    ok: true,
    entity,
    id,
    action: lifecycleAction,
    archived: lifecycleAction === "archive",
    deleted: lifecycleAction === "permanent_delete",
  });
}

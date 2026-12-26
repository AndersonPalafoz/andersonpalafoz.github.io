import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import {
  activities,
  attendances,
  certificates,
  classSessions,
  courseOfferAttendance,
  courseOffers,
  courseOfferStudents,
  courseOfferTeacherAssignments,
  coursePurchases,
  courses,
  directMessages,
  enrollments,
  externalClassAttendance,
  externalClasses,
  externalClassGrades,
  externalClassTeacherAssignments,
  externalStudents,
  speakingAttempts,
  userActivityProgress,
  users,
} from "@/drizzle/schema";
import { db } from "@/lib/db";
import { requireTeacherOrAdmin, type AdminAuthSession } from "@/lib/admin-auth";
import { isAdminRole } from "@/lib/role-capabilities";
import { classifyCourseContext, type CourseContext } from "@/lib/course-contexts";
import {
  explicitContextId,
  loadContextAssignments,
  loadManualPayments,
  type ManualPaymentRecord,
} from "@/lib/course-context-server";
import { isTechnicalLearnerIdentity } from "@/lib/technical-identities";
import { getExcusedAttendancePolicies } from "@/lib/attendance-policy-server";
import {
  attendanceEntryFromMap,
  emailNameIdentity,
  gradesAverage,
  IdentityUnion,
  normalizeAttendanceStatus,
  paymentSummary,
  studentRecordKey,
  summarizeAttendance,
  type AttendanceEntry,
  type PaymentSummary,
} from "@/lib/student-record";

/**
 * Agregação da ficha única no servidor. Permissão fail-closed: admin vê
 * tudo; professor só o que tem vínculo explícito (oferta dono/atribuído,
 * turma externa dono/atribuído ou aluno com teacherId dele). Solicitação
 * pendente sem vínculo NÃO entra para professor qualquer (M2): quem vê
 * pendente é admin (quem aprova) ou o professor responsável (teacherId);
 * pendente já matriculado numa turma do professor entra pela matrícula.
 * Sem migration: a unificação é de leitura, sobre as tabelas existentes.
 */

export interface StudentEnrollmentRecord {
  source: "offer" | "external-class" | "course";
  offerId: number | null;
  classId: number | null;
  courseId: number | null;
  courseOfferStudentId: number | null;
  externalStudentId: number | null;
  title: string;
  institution: string | null;
  academicTerm: string | null;
  classDays: string | null;
  classTime: string | null;
  status: string;
  notes: string | null;
  enrolledAt: string | null;
  completedAt: string | null;
  context: CourseContext;
  attendance: ReturnType<typeof summarizeAttendance>;
  grades: Array<{
    id: number;
    assessmentTitle: string;
    assessmentType: string;
    score: string;
    maxScore: string;
    assessmentDate: string | null;
    feedback: string | null;
  }>;
  gradesAverage: number | null;
  payment: PaymentSummary;
  manualPayments: Array<{ id: number; amount: string; paidAt: string; method: string; note: string | null }>;
  certificatePending: boolean;
}

export interface StudentRecord {
  key: string;
  name: string;
  socialName: string | null;
  email: string | null;
  phone: string | null;
  studentIdNumber: string | null;
  userId: number | null;
  externalStudentIds: number[];
  courseOfferStudentIds: number[];
  approvalStatus: string | null;
  requestedRole: string | null;
  createdAt: string | null;
  lastActivityAt: string | null;
  status: string;
  contextIds: CourseContext["id"][];
  turmaKeys: string[];
  paymentOverdue: boolean;
  certificatePending: boolean;
  enrollments: StudentEnrollmentRecord[];
  tasks: Array<{
    progressId: number;
    activityId: number;
    title: string;
    type: string;
    courseId: number;
    status: string;
    score: number | null;
    submittedAt: string | null;
    completedAt: string | null;
    teacherFeedback: string | null;
    hasAudioResponse: boolean;
  }>;
  speaking: Array<{
    attemptId: number;
    activityId: number;
    title: string;
    attemptNumber: number;
    transcript: string | null;
    teacherFeedback: string | null;
    hasTeacherAudioFeedback: boolean;
    submittedAt: string;
  }>;
  certificates: Array<{
    id: number;
    courseId: number;
    courseTitle: string | null;
    level: string;
    issuedAt: string;
    certificateCode: string | null;
  }>;
  messages: Array<{
    id: number;
    direction: "sent" | "received";
    subject: string;
    body: string;
    isRead: boolean;
    createdAt: string;
  }>;
  history: Array<{ at: string; label: string; detail: string | null }>;
}

export interface TurmaOption {
  key: string;
  label: string;
  offerId: number | null;
  classId: number | null;
  contextId: CourseContext["id"];
  studentCount: number;
}

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function loadStudentRecords(): Promise<{
  session: AdminAuthSession;
  records: StudentRecord[];
  turmas: TurmaOption[];
} | null> {
  const session = await requireTeacherOrAdmin();
  if (!session?.user?.id) return null;
  const actorId = session.user.id;
  const isAdmin = isAdminRole(session.user.role);

  const [
    allOffers,
    offerAssignments,
    allExternalClasses,
    externalAssignments,
    allCourses,
  ] = await Promise.all([
    db.query.courseOffers.findMany({ where: isNull(courseOffers.deletedAt) }),
    db.query.courseOfferTeacherAssignments.findMany(),
    db.query.externalClasses.findMany({ where: isNull(externalClasses.deletedAt) }),
    db.query.externalClassTeacherAssignments.findMany(),
    db.query.courses.findMany({ where: isNull(courses.deletedAt) }),
  ]);
  const [contextAssignments, manualPaymentRows] = await Promise.all([
    loadContextAssignments(),
    loadManualPayments(),
  ]);
  const manualFor = (match: (payment: ManualPaymentRecord) => boolean) =>
    manualPaymentRows.filter(match);
  const serializeManual = (rows: ManualPaymentRecord[]) =>
    rows
      .slice()
      .sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime())
      .map((row) => ({
        id: row.id,
        amount: row.amount,
        paidAt: row.paidAt.toISOString(),
        method: row.method,
        note: row.note,
      }));

  const scopedOfferIds = new Set(
    allOffers
      .filter(
        (offer) =>
          isAdmin ||
          offer.ownerTeacherId === actorId ||
          offerAssignments.some((a) => a.offerId === offer.id && a.teacherId === actorId),
      )
      .map((offer) => offer.id),
  );
  const scopedClassIds = new Set(
    allExternalClasses
      .filter(
        (cls) =>
          isAdmin ||
          cls.teacherId === actorId ||
          externalAssignments.some((a) => a.externalClassId === cls.id && a.teacherId === actorId),
      )
      .map((cls) => cls.id),
  );
  const offers = allOffers.filter((offer) => scopedOfferIds.has(offer.id));
  const classes = allExternalClasses.filter((cls) => scopedClassIds.has(cls.id));
  const scopedCourseIds = new Set(offers.map((offer) => offer.courseId));
  const courseById = new Map(allCourses.map((course) => [course.id, course]));
  const offerById = new Map(offers.map((offer) => [offer.id, offer]));
  const classById = new Map(classes.map((cls) => [cls.id, cls]));
  const [offerPolicies, classPolicies, coursePolicies] = await Promise.all([
    getExcusedAttendancePolicies("offer", offers.map((offer) => offer.id)),
    getExcusedAttendancePolicies("externalClass", classes.map((cls) => cls.id)),
    getExcusedAttendancePolicies("course", allCourses.map((course) => course.id)),
  ]);

  const [
    offerStudents,
    externalStudentRows,
    enrollmentRows,
    userRows,
    offerAttendance,
    externalAttendance,
    gradeRows,
    activityRows,
    progressRows,
    speakingRows,
    certificateRows,
    purchaseRows,
    sessionRows,
    attendanceRows,
    messageRows,
  ] = await Promise.all([
    scopedOfferIds.size
      ? db.query.courseOfferStudents.findMany({ where: inArray(courseOfferStudents.offerId, [...scopedOfferIds]) })
      : Promise.resolve([]),
    scopedClassIds.size
      ? db.query.externalStudents.findMany({ where: inArray(externalStudents.externalClassId, [...scopedClassIds]) })
      : Promise.resolve([]),
    isAdmin
      ? db.query.enrollments.findMany()
      : scopedCourseIds.size
        ? db.query.enrollments.findMany({ where: inArray(enrollments.courseId, [...scopedCourseIds]) })
        : Promise.resolve([]),
    db.query.users.findMany({ where: and(eq(users.role, "user"), isNull(users.deletedAt)) }),
    scopedOfferIds.size
      ? db.query.courseOfferAttendance.findMany({ where: inArray(courseOfferAttendance.offerId, [...scopedOfferIds]) })
      : Promise.resolve([]),
    scopedClassIds.size
      ? db.query.externalClassAttendance.findMany({ where: inArray(externalClassAttendance.externalClassId, [...scopedClassIds]) })
      : Promise.resolve([]),
    scopedClassIds.size
      ? db.query.externalClassGrades.findMany({
          where: inArray(externalClassGrades.externalClassId, [...scopedClassIds]),
          orderBy: desc(externalClassGrades.createdAt),
        })
      : Promise.resolve([]),
    db.query.activities.findMany(),
    db.query.userActivityProgress.findMany({ orderBy: desc(userActivityProgress.submittedAt) }),
    db.query.speakingAttempts.findMany({ orderBy: desc(speakingAttempts.submittedAt) }),
    db.query.certificates.findMany({ orderBy: desc(certificates.issuedAt) }),
    db.query.coursePurchases.findMany(),
    db.query.classSessions.findMany(),
    db.query.attendances.findMany(),
    db.query.directMessages.findMany({
      where: isAdmin
        ? undefined
        : or(eq(directMessages.senderId, actorId), eq(directMessages.receiverId, actorId)),
      orderBy: desc(directMessages.createdAt),
    }),
  ]);

  const visibleUsers = userRows.filter((user) => !isTechnicalLearnerIdentity(user));
  const userById = new Map(visibleUsers.map((user) => [user.id, user]));
  const activityById = new Map(activityRows.map((activity) => [activity.id, activity]));

  // ---- união de identidades (mesmo aluno, vários contextos = 1 ficha)
  const union = new IdentityUnion();
  const nodeOf = {
    user: (id: number) => `user-${id}`,
    external: (id: number) => `external-${id}`,
    offerStudent: (id: number) => `offer-student-${id}`,
  };
  for (const student of offerStudents) {
    union.add(nodeOf.offerStudent(student.id));
    if (student.userId) union.union(nodeOf.offerStudent(student.id), nodeOf.user(student.userId));
    if (student.externalStudentId) union.union(nodeOf.offerStudent(student.id), nodeOf.external(student.externalStudentId));
    const identity = emailNameIdentity(student.email, student.name);
    if (identity) union.union(nodeOf.offerStudent(student.id), identity);
  }
  for (const student of externalStudentRows) {
    union.add(nodeOf.external(student.id));
    if (student.userId) union.union(nodeOf.external(student.id), nodeOf.user(student.userId));
    const identity = emailNameIdentity(student.email, student.name);
    if (identity) union.union(nodeOf.external(student.id), identity);
  }
  for (const enrollment of enrollmentRows) union.add(nodeOf.user(enrollment.userId));
  for (const user of visibleUsers) {
    const standalone = isAdmin || user.teacherId === actorId;
    if (standalone) union.add(nodeOf.user(user.id));
    const identity = emailNameIdentity(user.email, user.name);
    if (identity && (standalone || offerStudents.some((s) => s.userId === user.id) || externalStudentRows.some((s) => s.userId === user.id))) {
      union.union(nodeOf.user(user.id), identity);
    }
  }

  interface Bucket {
    userIds: Set<number>;
    externalIds: Set<number>;
    offerStudentIds: Set<number>;
  }
  const buckets = new Map<string, Bucket>();
  const bucketFor = (node: string): Bucket => {
    const group = union.groupOf(node);
    let bucket = buckets.get(group);
    if (!bucket) {
      bucket = { userIds: new Set(), externalIds: new Set(), offerStudentIds: new Set() };
      buckets.set(group, bucket);
    }
    return bucket;
  };
  for (const student of offerStudents) bucketFor(nodeOf.offerStudent(student.id)).offerStudentIds.add(student.id);
  for (const student of externalStudentRows) bucketFor(nodeOf.external(student.id)).externalIds.add(student.id);
  for (const enrollment of enrollmentRows) bucketFor(nodeOf.user(enrollment.userId)).userIds.add(enrollment.userId);
  for (const user of visibleUsers) {
    const standalone = isAdmin || user.teacherId === actorId;
    if (standalone) bucketFor(nodeOf.user(user.id)).userIds.add(user.id);
  }
  // Vínculos declarados nas matrículas também identificam a conta.
  for (const student of offerStudents) if (student.userId) bucketFor(nodeOf.offerStudent(student.id)).userIds.add(student.userId);
  for (const student of externalStudentRows) if (student.userId) bucketFor(nodeOf.external(student.id)).userIds.add(student.userId);

  const records: StudentRecord[] = [];

  for (const bucket of buckets.values()) {
    const userId = [...bucket.userIds][0] ?? null;
    const user = userId ? userById.get(userId) : undefined;
    const myOfferStudents = offerStudents.filter((s) => bucket.offerStudentIds.has(s.id));
    const myExternal = externalStudentRows.filter((s) => bucket.externalIds.has(s.id));
    const myEnrollments = enrollmentRows.filter((e) => bucket.userIds.has(e.userId));
    if (!user && !myOfferStudents.length && !myExternal.length) continue;
    if (user && isTechnicalLearnerIdentity(user)) continue;

    const key = studentRecordKey({
      userId,
      externalStudentId: myExternal[0]?.id ?? null,
      courseOfferStudentId: myOfferStudents[0]?.id ?? null,
    });
    if (!key) continue;

    const name =
      user?.name || myOfferStudents[0]?.name || myExternal[0]?.name || "Aluno sem nome";
    const email = user?.email || myOfferStudents.find((s) => s.email)?.email || myExternal.find((s) => s.email)?.email || null;
    const phone = user?.phone || myExternal.find((s) => s.phone)?.phone || null;
    const studentIdNumber =
      myOfferStudents.find((s) => s.studentIdNumber)?.studentIdNumber ||
      myExternal.find((s) => s.studentIdNumber)?.studentIdNumber ||
      null;

    const myCertificates = certificateRows.filter(
      (cert) =>
        (userId && cert.userId === userId) ||
        (email && cert.recipientEmail?.toLowerCase() === email.toLowerCase()),
    );
    const certificateCourseIds = new Set(myCertificates.map((cert) => cert.courseId));

    const enrollmentRecords: StudentEnrollmentRecord[] = [];
    const seenOfferIds = new Set<number>();

    for (const student of myOfferStudents) {
      const offer = offerById.get(student.offerId);
      if (!offer) continue;
      seenOfferIds.add(offer.id);
      const course = courseById.get(offer.courseId);
      const context = classifyCourseContext({
        explicitContextId: explicitContextId(contextAssignments, ["offer", offer.id], ["course", offer.courseId]),
        institution: offer.institution,
        offerName: offer.offerName,
        courseTitle: course?.title,
        category: course?.category,
        modality: offer.modality,
      });
      const offerManualPayments = manualFor(
        (payment) =>
          payment.courseOfferStudentId === student.id ||
          (payment.offerId === offer.id && payment.userId !== null && payment.userId === userId),
      );
      const entries: AttendanceEntry[] = [];
      for (const row of offerAttendance.filter((a) => a.offerId === offer.id)) {
        const entry = attendanceEntryFromMap(row.attendanceData, row.date, [student.id]);
        if (entry) entries.push(entry);
      }
      // Chamada por sessão (aulas individuais/turma interna) do mesmo curso/oferta.
      if (userId) {
        for (const attendance of attendanceRows.filter((a) => a.studentId === userId)) {
          const classSession = sessionRows.find((s) => s.id === attendance.sessionId);
          if (!classSession || (classSession.offerId !== offer.id && classSession.courseId !== offer.courseId)) continue;
          const status = normalizeAttendanceStatus(attendance.status) ?? (attendance.present ? "present" : "absent");
          const date = iso(classSession.scheduledAt)?.slice(0, 10);
          if (date && !entries.some((e) => e.date === date)) entries.push({ date, status });
        }
      }
      const attendance = summarizeAttendance(entries, offerPolicies.get(offer.id) ?? coursePolicies.get(offer.courseId));
      const grades = gradeRows
        .filter((g) => g.courseOfferStudentId === student.id || (student.externalStudentId && g.studentId === student.externalStudentId && g.offerId === offer.id))
        .map((g) => ({
          id: g.id,
          assessmentTitle: g.assessmentTitle,
          assessmentType: g.assessmentType,
          score: g.score,
          maxScore: g.maxScore,
          assessmentDate: g.assessmentDate,
          feedback: g.feedback,
        }));
      const completed = Boolean(student.completedAt) || student.status === "completed";
      enrollmentRecords.push({
        source: "offer",
        offerId: offer.id,
        classId: offer.sourceExternalClassId ?? null,
        courseId: offer.courseId,
        courseOfferStudentId: student.id,
        externalStudentId: student.externalStudentId ?? null,
        title: offer.offerName,
        institution: offer.institution,
        academicTerm: offer.academicTerm,
        classDays: offer.classDays,
        classTime: offer.classTime,
        status: student.status,
        notes: student.notes,
        enrolledAt: iso(student.enrolledAt),
        completedAt: iso(student.completedAt),
        context,
        attendance,
        grades,
        gradesAverage: gradesAverage(grades),
        payment: paymentSummary({
          contextId: context.id,
          enrollmentStatus: student.status,
          fulfilledAt: purchaseRows.filter((p) => p.userId === userId && p.courseId === offer.courseId).map((p) => p.fulfilledAt),
          manualPayments: offerManualPayments,
          presenceCount: attendance.present + attendance.late,
          offerName: offer.offerName,
          courseTitle: course?.title,
        }),
        manualPayments: serializeManual(offerManualPayments),
        certificatePending: completed && !certificateCourseIds.has(offer.courseId),
      });
    }

    for (const student of myExternal) {
      const cls = classById.get(student.externalClassId);
      if (!cls) continue;
      // Se já existe oferta ligada a esta turma na ficha, não duplicar.
      if (offers.some((offer) => offer.sourceExternalClassId === cls.id && seenOfferIds.has(offer.id))) continue;
      const context = classifyCourseContext({
        explicitContextId: explicitContextId(contextAssignments, ["external_class", cls.id]),
        institution: cls.institution,
        offerName: cls.className,
        courseTitle: cls.courseName,
        modality: cls.modality,
      });
      const classManualPayments = manualFor(
        (payment) =>
          payment.externalStudentId === student.id ||
          (payment.externalClassId === cls.id && payment.userId !== null && payment.userId === userId),
      );
      const entries: AttendanceEntry[] = [];
      for (const row of externalAttendance.filter((a) => a.externalClassId === cls.id)) {
        const entry = attendanceEntryFromMap(row.attendanceData, row.date, [student.id]);
        if (entry) entries.push(entry);
      }
      const attendance = summarizeAttendance(entries, classPolicies.get(cls.id));
      const grades = gradeRows
        .filter((g) => g.studentId === student.id)
        .map((g) => ({
          id: g.id,
          assessmentTitle: g.assessmentTitle,
          assessmentType: g.assessmentType,
          score: g.score,
          maxScore: g.maxScore,
          assessmentDate: g.assessmentDate,
          feedback: g.feedback,
        }));
      const completed = student.status === "completed";
      enrollmentRecords.push({
        source: "external-class",
        offerId: null,
        classId: cls.id,
        courseId: null,
        courseOfferStudentId: null,
        externalStudentId: student.id,
        title: `${cls.className} — ${cls.courseName}`,
        institution: cls.institution,
        academicTerm: cls.academicTerm,
        classDays: cls.classDays,
        classTime: cls.classTime,
        status: student.status,
        notes: student.notes,
        enrolledAt: iso(student.createdAt),
        completedAt: null,
        context,
        attendance,
        grades,
        gradesAverage: gradesAverage(grades),
        payment: paymentSummary({
          contextId: context.id,
          enrollmentStatus: student.status,
          fulfilledAt: [],
          manualPayments: classManualPayments,
          presenceCount: attendance.present + attendance.late,
          offerName: cls.className,
          courseTitle: cls.courseName,
        }),
        manualPayments: serializeManual(classManualPayments),
        certificatePending: completed && myCertificates.length === 0,
      });
    }

    for (const enrollment of myEnrollments) {
      if (enrollmentRecords.some((record) => record.courseId === enrollment.courseId)) continue;
      const course = courseById.get(enrollment.courseId);
      const context = classifyCourseContext({
        explicitContextId: explicitContextId(contextAssignments, ["course", enrollment.courseId]),
        courseTitle: course?.title,
        category: course?.category,
        modality: course?.modality,
      });
      const courseManualPayments = manualFor(
        (payment) =>
          payment.courseId === enrollment.courseId &&
          payment.offerId === null &&
          payment.userId !== null &&
          payment.userId === userId,
      );
      const entries: AttendanceEntry[] = [];
      if (userId) {
        for (const attendance of attendanceRows.filter((a) => a.studentId === userId)) {
          const classSession = sessionRows.find((s) => s.id === attendance.sessionId);
          if (!classSession || classSession.courseId !== enrollment.courseId) continue;
          const status = normalizeAttendanceStatus(attendance.status) ?? (attendance.present ? "present" : "absent");
          const date = iso(classSession.scheduledAt)?.slice(0, 10);
          if (date) entries.push({ date, status });
        }
      }
      const attendance = summarizeAttendance(entries, coursePolicies.get(enrollment.courseId));
      enrollmentRecords.push({
        source: "course",
        offerId: null,
        classId: null,
        courseId: enrollment.courseId,
        courseOfferStudentId: null,
        externalStudentId: null,
        title: course?.title ?? `Curso #${enrollment.courseId}`,
        institution: null,
        academicTerm: null,
        classDays: course?.classDays ?? null,
        classTime: course?.classTime ?? null,
        status: enrollment.status,
        notes: null,
        enrolledAt: iso(enrollment.enrolledAt),
        completedAt: iso(enrollment.completedAt),
        context,
        attendance,
        grades: [],
        gradesAverage: null,
        payment: paymentSummary({
          contextId: context.id,
          enrollmentStatus: enrollment.status,
          fulfilledAt: purchaseRows.filter((p) => p.userId === userId && p.courseId === enrollment.courseId).map((p) => p.fulfilledAt),
          manualPayments: courseManualPayments,
          presenceCount: attendance.present + attendance.late,
          courseTitle: course?.title,
        }),
        manualPayments: serializeManual(courseManualPayments),
        certificatePending: Boolean(enrollment.completedAt) && !certificateCourseIds.has(enrollment.courseId),
      });
    }

    const inScopeActivity = (activityId: number) => {
      const activity = activityById.get(activityId);
      if (!activity) return false;
      if (isAdmin) return true;
      return scopedCourseIds.has(activity.courseId) || (activity.offerId !== null && scopedOfferIds.has(activity.offerId));
    };

    const tasks = userId
      ? progressRows
          .filter((progress) => progress.userId === userId && inScopeActivity(progress.activityId))
          .map((progress) => {
            const activity = activityById.get(progress.activityId);
            return {
              progressId: progress.id,
              activityId: progress.activityId,
              title: activity?.title ?? `Atividade #${progress.activityId}`,
              type: activity?.type ?? "activity",
              courseId: activity?.courseId ?? 0,
              status: progress.status,
              score: progress.score ?? null,
              submittedAt: iso(progress.submittedAt),
              completedAt: iso(progress.completedAt),
              teacherFeedback: progress.teacherFeedback,
              hasAudioResponse: Boolean(progress.audioResponseUrl),
            };
          })
      : [];

    const speaking = userId
      ? speakingRows
          .filter((attempt) => attempt.userId === userId && inScopeActivity(attempt.activityId))
          .map((attempt) => ({
            attemptId: attempt.id,
            activityId: attempt.activityId,
            title: activityById.get(attempt.activityId)?.title ?? `Speaking #${attempt.activityId}`,
            attemptNumber: attempt.attemptNumber,
            transcript: attempt.transcript,
            teacherFeedback: attempt.teacherFeedback,
            hasTeacherAudioFeedback: Boolean(attempt.teacherAudioFeedbackUrl),
            submittedAt: iso(attempt.submittedAt) ?? "",
          }))
      : [];

    const messages = userId
      ? messageRows
          .filter((message) => message.senderId === userId || message.receiverId === userId)
          .map((message) => ({
            id: message.id,
            direction: (message.senderId === userId ? "received" : "sent") as "sent" | "received",
            subject: message.subject,
            body: message.body,
            isRead: message.isRead,
            createdAt: iso(message.createdAt) ?? "",
          }))
      : [];

    const history: StudentRecord["history"] = [];
    if (user) {
      history.push({
        at: iso(user.createdAt) ?? "",
        label: user.approvalStatus === "pending" ? "Solicitação de acesso aguardando revisão" : "Conta criada / solicitação registrada",
        detail: `Status da conta: ${user.approvalStatus}`,
      });
    }
    for (const enrollment of enrollmentRecords) {
      if (enrollment.enrolledAt) history.push({ at: enrollment.enrolledAt, label: `Matrícula: ${enrollment.title}`, detail: enrollment.context.label });
      if (enrollment.completedAt) history.push({ at: enrollment.completedAt, label: `Conclusão: ${enrollment.title}`, detail: null });
      for (const entry of enrollment.attendance.entries) {
        history.push({ at: `${entry.date}T12:00:00.000Z`, label: `Presença (${enrollment.title})`, detail: entry.status });
      }
      for (const grade of enrollment.grades) {
        if (grade.assessmentDate) history.push({ at: `${grade.assessmentDate.slice(0, 10)}T12:00:00.000Z`, label: `Nota: ${grade.assessmentTitle}`, detail: `${grade.score}/${grade.maxScore}` });
      }
    }
    for (const task of tasks) {
      if (task.submittedAt) history.push({ at: task.submittedAt, label: `Tarefa entregue: ${task.title}`, detail: task.teacherFeedback ? "Com feedback do professor" : "Aguardando correção" });
    }
    for (const attempt of speaking) {
      history.push({ at: attempt.submittedAt, label: `Speaking: ${attempt.title} (tentativa ${attempt.attemptNumber})`, detail: attempt.teacherFeedback ? "Com feedback do professor" : "Aguardando feedback" });
    }
    for (const cert of myCertificates) {
      history.push({ at: iso(cert.issuedAt) ?? "", label: "Certificado de conclusão emitido", detail: courseById.get(cert.courseId)?.title ?? cert.level });
    }
    for (const enrollment of enrollmentRecords) {
      for (const payment of enrollment.manualPayments) {
        history.push({
          at: payment.paidAt,
          label: `Pagamento manual (Pix) registrado: ${enrollment.title}`,
          detail: `${Number(payment.amount).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}${payment.note ? ` · ${payment.note}` : ""}`,
        });
      }
    }
    for (const message of messages) {
      history.push({ at: message.createdAt, label: message.direction === "sent" ? "Mensagem interna enviada ao aluno" : "Mensagem interna recebida do aluno", detail: message.subject });
    }
    history.sort((a, b) => b.at.localeCompare(a.at));

    const activityDates = [
      iso(user?.lastSignedIn),
      ...tasks.map((t) => t.submittedAt),
      ...speaking.map((s) => s.submittedAt),
      ...enrollmentRecords.flatMap((e) => e.attendance.entries.map((entry) => `${entry.date}T12:00:00.000Z`)),
      ...messages.map((m) => m.createdAt),
    ].filter((value): value is string => Boolean(value));
    activityDates.sort();

    records.push({
      key,
      name,
      socialName: user?.socialName || myOfferStudents.find((s) => s.socialName)?.socialName || myExternal.find((s) => s.socialName)?.socialName || null,
      email,
      phone,
      studentIdNumber,
      userId,
      externalStudentIds: [...bucket.externalIds],
      courseOfferStudentIds: [...bucket.offerStudentIds],
      approvalStatus: user?.approvalStatus ?? null,
      requestedRole: user?.requestedRole ?? null,
      createdAt: iso(user?.createdAt) ?? iso(myExternal[0]?.createdAt) ?? iso(myOfferStudents[0]?.createdAt),
      lastActivityAt: activityDates[activityDates.length - 1] ?? null,
      status:
        user?.approvalStatus === "pending"
          ? "pending"
          : enrollmentRecords.find((e) => e.status === "active")?.status ?? enrollmentRecords[0]?.status ?? user?.approvalStatus ?? "active",
      contextIds: [...new Set(enrollmentRecords.map((e) => e.context.id))],
      turmaKeys: enrollmentRecords.flatMap((e) => [
        ...(e.offerId ? [`offer-${e.offerId}`] : []),
        ...(e.classId ? [`class-${e.classId}`] : []),
      ]),
      paymentOverdue: enrollmentRecords.some((e) => e.payment.overdue),
      certificatePending: enrollmentRecords.some((e) => e.certificatePending),
      enrollments: enrollmentRecords,
      tasks,
      speaking,
      certificates: myCertificates.map((cert) => ({
        id: cert.id,
        courseId: cert.courseId,
        courseTitle: courseById.get(cert.courseId)?.title ?? null,
        level: cert.level,
        issuedAt: iso(cert.issuedAt) ?? "",
        certificateCode: cert.certificateCode,
      })),
      messages,
      history: history.slice(0, 80),
    });
  }

  records.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  const turmas: TurmaOption[] = [
    ...offers.map((offer) => ({
      key: `offer-${offer.id}`,
      label: `${offer.offerName}${offer.institution ? ` · ${offer.institution}` : ""} (${offer.academicTerm})`,
      offerId: offer.id,
      classId: offer.sourceExternalClassId ?? null,
      contextId: classifyCourseContext({
        explicitContextId: explicitContextId(contextAssignments, ["offer", offer.id], ["course", offer.courseId]),
        institution: offer.institution,
        offerName: offer.offerName,
        courseTitle: courseById.get(offer.courseId)?.title,
        category: courseById.get(offer.courseId)?.category,
        modality: offer.modality,
      }).id,
      studentCount: offerStudents.filter((s) => s.offerId === offer.id).length,
    })),
    ...classes
      .filter((cls) => !offers.some((offer) => offer.sourceExternalClassId === cls.id))
      .map((cls) => ({
        key: `class-${cls.id}`,
        label: `${cls.className} · ${cls.institution} (${cls.academicTerm})`,
        offerId: null,
        classId: cls.id,
        contextId: classifyCourseContext({
          explicitContextId: explicitContextId(contextAssignments, ["external_class", cls.id]),
          institution: cls.institution,
          offerName: cls.className,
          courseTitle: cls.courseName,
          modality: cls.modality,
        }).id,
        studentCount: externalStudentRows.filter((s) => s.externalClassId === cls.id).length,
      })),
  ];

  return { session, records, turmas };
}

export async function findStudentRecord(key: string) {
  const loaded = await loadStudentRecords();
  if (!loaded) return null;
  const record = loaded.records.find(
    (candidate) =>
      candidate.key === key ||
      (key.startsWith("user-") && candidate.userId === Number(key.slice(5))) ||
      (key.startsWith("external-") && candidate.externalStudentIds.includes(Number(key.slice(9)))) ||
      (key.startsWith("offer-student-") && candidate.courseOfferStudentIds.includes(Number(key.slice(14)))),
  );
  return { ...loaded, record: record ?? null };
}

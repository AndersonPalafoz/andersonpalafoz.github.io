import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { courses, users } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { canManageCourse, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { createCourseOffer, createCourseOfferWithNewCourse, listCourseOffers } from "@/lib/course-offer-service";
import { ADMIN_AUDIT_ACTIONS, logAdminActivity } from "@/lib/admin-audit";
import { validateCourseOfferDuration } from "@/lib/course-offer-duration";
import { classifyCourseContext, isCourseContextId } from "@/lib/course-contexts";
import { explicitContextId, loadContextAssignments, setContextAssignment } from "@/lib/course-context-server";
import { EXCUSED_POLICY_MIGRATION_PENDING_MESSAGE, getExcusedAttendancePolicies, setExcusedAttendancePolicy } from "@/lib/attendance-policy-server";
import { DEFAULT_EXCUSED_ATTENDANCE_POLICY, isExcusedAttendancePolicy } from "@/lib/attendance-rule";

const GLOBAL_ROLES = new Set(["admin", "super_admin"]);

async function resolveUser(session: Awaited<ReturnType<typeof requireTeacherOrAdmin>>) {
  const email = session?.user.email?.toLowerCase();
  if (!email) return undefined;
  return db.query.users.findFirst({ where: eq(users.email, email) });
}

export async function GET(request: NextRequest) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const user = await resolveUser(session);
  if (!user) return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  const includeDeleted = request.nextUrl.searchParams.get("includeDeleted") === "true" && GLOBAL_ROLES.has(user.role);
  const offers = await listCourseOffers({ userId: user.id, globalAdmin: GLOBAL_ROLES.has(user.role), includeDeleted });
  const assignments = await loadContextAssignments();
  const policies = await getExcusedAttendancePolicies("offer", offers.map((offer) => offer.id));
  return NextResponse.json({
    offers: offers.map((offer) => ({
      ...offer,
      excusedAttendancePolicy: policies.get(offer.id) ?? DEFAULT_EXCUSED_ATTENDANCE_POLICY,
      contextId: explicitContextId(assignments, ["offer", offer.id], ["course", offer.courseId]),
      suggestedContextId: classifyCourseContext({
        institution: offer.institution,
        offerName: offer.offerName,
        modality: offer.modality,
      }).id,
    })),
  });
}

export async function POST(request: NextRequest) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const user = await resolveUser(session);
  if (!user) return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });

  try {
    const body = await request.json();
    const newCourseInput = body.newCourse && typeof body.newCourse === "object" ? body.newCourse : null;
    const courseId = Number(body.courseId);
    const offerName = String(body.offerName ?? "").trim();
    const academicTerm = String(body.academicTerm ?? "").trim();
    const institution = body.institution ? String(body.institution).trim() : null;
    if (institution?.toLowerCase() === "simal") {
      return NextResponse.json({ error: "Turmas SIMAL devem ser criadas na área de turmas externas." }, { status: 400 });
    }
    const newCourseTitle = newCourseInput ? String(newCourseInput.title ?? "").trim() : "";
    const newCourseLevel = newCourseInput ? String(newCourseInput.level ?? "").trim() : "";
    if (newCourseInput && (newCourseTitle.length < 3 || newCourseTitle.length > 255 || !newCourseLevel || newCourseLevel.length > 50)) {
      return NextResponse.json({ error: "Informe título (3–255 caracteres) e nível do novo curso." }, { status: 400 });
    }
    if ((!newCourseInput && (!Number.isInteger(courseId) || courseId <= 0)) || !offerName || !academicTerm) {
      return NextResponse.json({ error: "Curso, nome da oferta e período acadêmico são obrigatórios." }, { status: 400 });
    }
    const duration = validateCourseOfferDuration(body);
    if (!duration.ok) return NextResponse.json({ error: duration.error }, { status: 400 });
    const startDate = body.startDate ? new Date(body.startDate) : null;
    const endDate = body.endDate ? new Date(body.endDate) : null;
    if (!startDate || !endDate || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return NextResponse.json({ error: "Datas de início e término são obrigatórias." }, { status: 400 });
    if (endDate < startDate) return NextResponse.json({ error: "A data de término deve ser posterior ao início." }, { status: 400 });
    if (!body.classDays || !body.classTime) return NextResponse.json({ error: "Dias e horário dos encontros são obrigatórios." }, { status: 400 });
    if (body.excusedAttendancePolicy !== undefined && body.excusedAttendancePolicy !== "inherit" && !isExcusedAttendancePolicy(body.excusedAttendancePolicy)) {
      return NextResponse.json({ error: "Regra da justificada inválida: use absence (conta como falta) ou neutral (neutra)." }, { status: 400 });
    }
    if (body.contextId !== undefined && body.contextId !== null && !isCourseContextId(body.contextId)) {
      return NextResponse.json({ error: "Contexto de curso inválido." }, { status: 400 });
    }
    const globalAdmin = GLOBAL_ROLES.has(user.role);
    // N1: criar oferta concede gestão do curso (canManageCourse). Em curso
    // existente, professor só cria se já gerencia o curso por vínculo
    // explícito; curso novo entra junto com a oferta, em transação.
    // Sem isto qualquer professor assumia curso pago/alheio criando oferta.
    if (!newCourseInput) {
      const course = await db.query.courses.findFirst({ where: eq(courses.id, courseId) });
      if (!course || course.deletedAt) return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
      if (!globalAdmin && !(await canManageCourse(session, courseId))) {
        return NextResponse.json({ error: "Professor só pode criar oferta em curso que já gerencia. Peça a um administrador para vincular você ao curso." }, { status: 403 });
      }
    }
    if (!globalAdmin && body.contextId !== undefined && body.contextId !== null) {
      return NextResponse.json({ error: "Contexto do curso é definido pela administração." }, { status: 403 });
    }
    const ownerTeacherId = globalAdmin && Number.isInteger(Number(body.ownerTeacherId)) && Number(body.ownerTeacherId) > 0 ? Number(body.ownerTeacherId) : user.id;
    if (!globalAdmin && ownerTeacherId !== user.id) {
      return NextResponse.json({ error: "Professor não pode criar oferta em nome de outro usuário." }, { status: 403 });
    }
    if (globalAdmin && ownerTeacherId !== user.id) {
      const owner = await db.query.users.findFirst({ where: eq(users.id, ownerTeacherId) });
      if (!owner || owner.deletedAt || owner.approvalStatus !== "approved" || !["professor", "admin", "super_admin"].includes(owner.role)) {
        return NextResponse.json({ error: "Professor responsável inválido." }, { status: 400 });
      }
    }
    const offerPayload = {
      sourceExternalClassId: null,
      institution: body.institution ? String(body.institution).trim() : null,
      offerName,
      academicTerm,
      description: body.description ? String(body.description).trim() : null,
      classDays: body.classDays ? String(body.classDays).trim() : null,
      classTime: body.classTime ? String(body.classTime).trim() : null,
      workloadHours: duration.workloadHours,
      startDate,
      endDate,
      durationType: duration.durationType,
      durationValue: duration.durationValue,
      durationUnit: duration.durationUnit,
      modality: body.modality ? String(body.modality) : "Remota",
      meetingLink: body.meetingLink ? String(body.meetingLink).trim() : null,
      classroomLocation: body.classroomLocation ? String(body.classroomLocation).trim() : null,
      maxAbsencePercent: body.maxAbsencePercent !== undefined ? Number(body.maxAbsencePercent) : 25,
      hasUnits: Boolean(body.hasUnits),
      unitCount: body.unitCount ? Number(body.unitCount) : 1,
      gradingScope: body.gradingScope === "unit" ? "unit" : "course",
      gradingPolicy: ["standard", "unit", "simal"].includes(body.gradingPolicy) ? body.gradingPolicy : "standard",
      passingAverage: body.passingAverage !== undefined ? String(body.passingAverage).replace(",", ".") : "6",
      unitPassingAverages: body.unitPassingAverages ? String(body.unitPassingAverages) : null,
      gradeStatus: "open",
      // Professor cria rascunho; publicar é passo consciente depois.
      status: globalAdmin && body.status === "published" ? "published" : "draft",
    };
    const offer = newCourseInput
      ? await createCourseOfferWithNewCourse(
          {
            title: newCourseTitle,
            level: newCourseLevel,
            category: newCourseInput.category ? String(newCourseInput.category).trim().slice(0, 120) : null,
            description: newCourseInput.description ? String(newCourseInput.description).trim().slice(0, 4000) : null,
            instructor: user.name || user.email || "Professor",
          },
          { ...offerPayload, ownerTeacherId },
        )
      : await createCourseOffer({ ...offerPayload, courseId, ownerTeacherId });
    await logAdminActivity({
      adminEmail: user.email || "professor",
      action: ADMIN_AUDIT_ACTIONS.CREATE,
      targetName: offer.offerName,
      details: `Oferta ${offer.id} criada para o curso ${offer.courseId} (dono ${ownerTeacherId}, status ${offer.status}${newCourseInput ? ", curso novo" : ""}).`,
    });
    if (globalAdmin && body.contextId !== undefined) {
      await setContextAssignment({ entityType: "offer", entityId: offer.id, contextId: body.contextId, updatedBy: user.id });
    }
    let excusedAttendancePolicy = DEFAULT_EXCUSED_ATTENDANCE_POLICY;
    if (body.excusedAttendancePolicy !== undefined && body.excusedAttendancePolicy !== "inherit") {
      const savedPolicy = await setExcusedAttendancePolicy("offer", offer.id, body.excusedAttendancePolicy);
      if (!savedPolicy.saved) {
        return NextResponse.json(
          { error: savedPolicy.reason === "migration-pending" ? `Turma criada, mas a regra da justificada não foi gravada. ${EXCUSED_POLICY_MIGRATION_PENDING_MESSAGE}` : "Turma criada, mas a regra da justificada não foi gravada. Tente salvar de novo.", offer: { ...offer, excusedAttendancePolicy, contextId: body.contextId ?? null } },
          { status: 503 },
        );
      }
      excusedAttendancePolicy = body.excusedAttendancePolicy;
    }
    return NextResponse.json({ offer: { ...offer, excusedAttendancePolicy, contextId: body.contextId ?? null } }, { status: 201 });
  } catch (error) {
    console.error("Error creating course offer:", error);
    return NextResponse.json({ error: "Não foi possível criar a oferta." }, { status: 500 });
  }
}

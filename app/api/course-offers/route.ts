import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { courses, users } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { createCourseOffer, listCourseOffers } from "@/lib/course-offer-service";
import { validateCourseOfferDuration } from "@/lib/course-offer-duration";
import { classifyCourseContext, isCourseContextId } from "@/lib/course-contexts";
import { explicitContextId, loadContextAssignments, setContextAssignment } from "@/lib/course-context-server";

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
  return NextResponse.json({
    offers: offers.map((offer) => ({
      ...offer,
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
    const courseId = Number(body.courseId);
    const offerName = String(body.offerName ?? "").trim();
    const academicTerm = String(body.academicTerm ?? "").trim();
    const institution = body.institution ? String(body.institution).trim() : null;
    if (institution?.toLowerCase() === "simal") {
      return NextResponse.json({ error: "Turmas SIMAL devem ser criadas na área de turmas externas." }, { status: 400 });
    }
    if (!Number.isInteger(courseId) || courseId <= 0 || !offerName || !academicTerm) {
      return NextResponse.json({ error: "Curso, nome da oferta e período acadêmico são obrigatórios." }, { status: 400 });
    }
    const duration = validateCourseOfferDuration(body);
    if (!duration.ok) return NextResponse.json({ error: duration.error }, { status: 400 });
    const startDate = body.startDate ? new Date(body.startDate) : null;
    const endDate = body.endDate ? new Date(body.endDate) : null;
    if (!startDate || !endDate || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return NextResponse.json({ error: "Datas de início e término são obrigatórias." }, { status: 400 });
    if (endDate < startDate) return NextResponse.json({ error: "A data de término deve ser posterior ao início." }, { status: 400 });
    if (!body.classDays || !body.classTime) return NextResponse.json({ error: "Dias e horário dos encontros são obrigatórios." }, { status: 400 });
    if (body.contextId !== undefined && body.contextId !== null && !isCourseContextId(body.contextId)) {
      return NextResponse.json({ error: "Contexto de curso inválido." }, { status: 400 });
    }
    const course = await db.query.courses.findFirst({ where: eq(courses.id, courseId) });
    if (!course) return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });

    const globalAdmin = GLOBAL_ROLES.has(user.role);
    const ownerTeacherId = globalAdmin && Number.isInteger(Number(body.ownerTeacherId)) ? Number(body.ownerTeacherId) : user.id;
    if (!globalAdmin && ownerTeacherId !== user.id) {
      return NextResponse.json({ error: "Professor não pode criar oferta em nome de outro usuário." }, { status: 403 });
    }
    const offer = await createCourseOffer({
      courseId,
      sourceExternalClassId: null,
      institution: body.institution ? String(body.institution).trim() : null,
      offerName,
      academicTerm,
      ownerTeacherId,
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
      status: body.status === "published" ? "published" : "draft",
    });
    if (body.contextId !== undefined) {
      await setContextAssignment({ entityType: "offer", entityId: offer.id, contextId: body.contextId, updatedBy: user.id });
    }
    return NextResponse.json({ offer: { ...offer, contextId: body.contextId ?? null } }, { status: 201 });
  } catch (error) {
    console.error("Error creating course offer:", error);
    return NextResponse.json({ error: "Não foi possível criar a oferta." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { users } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { canManageCourseOffer, canReadCourseOffer, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { getCourseOfferById, restoreCourseOffer, softDeleteCourseOffer, updateCourseOffer } from "@/lib/course-offer-service";
import { validateCourseOfferDuration } from "@/lib/course-offer-duration";
import { isCourseContextId } from "@/lib/course-contexts";
import { explicitContextId, loadContextAssignments, setContextAssignment } from "@/lib/course-context-server";
import { EXCUSED_POLICY_MIGRATION_PENDING_MESSAGE, getExcusedAttendancePolicy, setExcusedAttendancePolicy } from "@/lib/attendance-policy-server";
import { isExcusedAttendancePolicy } from "@/lib/attendance-rule";

const GLOBAL_ROLES = new Set(["admin", "super_admin"]);
type RouteContext = { params: Promise<{ id: string }> };

async function getOfferId(context: RouteContext) {
  const { id } = await context.params;
  const offerId = Number(id);
  return Number.isInteger(offerId) && offerId > 0 ? offerId : null;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const offerId = await getOfferId(context);
  if (!offerId) return NextResponse.json({ error: "ID de oferta inválido." }, { status: 400 });
  if (!await canReadCourseOffer(session, offerId)) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const offer = await getCourseOfferById(offerId);
  if (!offer || offer.deletedAt) return NextResponse.json({ error: "Oferta não encontrada." }, { status: 404 });
  const assignments = await loadContextAssignments();
  return NextResponse.json({
    offer: { ...offer, excusedAttendancePolicy: await getExcusedAttendancePolicy("offer", offer.id), contextId: explicitContextId(assignments, ["offer", offer.id], ["course", offer.courseId]) },
  });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const offerId = await getOfferId(context);
  if (!offerId) return NextResponse.json({ error: "ID de oferta inválido." }, { status: 400 });
  if (!await canManageCourseOffer(session, offerId)) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  try {
    const body = await request.json();
    if (body.excusedAttendancePolicy !== undefined && body.excusedAttendancePolicy !== "inherit" && !isExcusedAttendancePolicy(body.excusedAttendancePolicy)) {
      return NextResponse.json({ error: "Regra da justificada inválida: use absence (conta como falta) ou neutral (neutra)." }, { status: 400 });
    }
    const forbidden = ["id", "courseId", "ownerTeacherId", "sourceExternalClassId", "createdAt", "deletedAt", "contextId", "excusedAttendancePolicy"];
    const payload = Object.fromEntries(Object.entries(body).filter(([key]) => !forbidden.includes(key)));
    const durationKeys = ["durationType", "durationValue", "durationUnit", "workloadHours"];
    if (durationKeys.some((key) => key in body)) {
      const current = await getCourseOfferById(offerId);
      if (!current) return NextResponse.json({ error: "Oferta não encontrada." }, { status: 404 });
      const duration = validateCourseOfferDuration({ ...current, ...body });
      if (!duration.ok) return NextResponse.json({ error: duration.error }, { status: 400 });
      Object.assign(payload, {
        durationType: duration.durationType,
        durationValue: duration.durationValue,
        durationUnit: duration.durationUnit,
        workloadHours: duration.workloadHours,
      });
    }
    if (payload.offerName !== undefined && !String(payload.offerName).trim()) {
      return NextResponse.json({ error: "O nome da oferta não pode ficar vazio." }, { status: 400 });
    }
    if (payload.academicTerm !== undefined && !String(payload.academicTerm).trim()) {
      return NextResponse.json({ error: "O período acadêmico não pode ficar vazio." }, { status: 400 });
    }
    if (body.contextId !== undefined && body.contextId !== null && !isCourseContextId(body.contextId)) {
      return NextResponse.json({ error: "Contexto de curso inválido." }, { status: 400 });
    }
    const offer = await updateCourseOffer(offerId, payload);
    if (!offer) return NextResponse.json({ error: "Oferta não encontrada." }, { status: 404 });
    if (body.contextId !== undefined) {
      const saved = await setContextAssignment({
        entityType: "offer",
        entityId: offerId,
        contextId: body.contextId,
        updatedBy: session.user.id ?? null,
      });
      if (!saved) {
        return NextResponse.json(
          { error: "Oferta salva, mas o contexto explícito não foi gravado. Tente salvar de novo." },
          { status: 503 },
        );
      }
    }
    let excusedAttendancePolicy = await getExcusedAttendancePolicy("offer", offerId);
    if (body.excusedAttendancePolicy !== undefined) {
      const savedPolicy = await setExcusedAttendancePolicy("offer", offerId, body.excusedAttendancePolicy === "inherit" ? null : body.excusedAttendancePolicy);
      if (!savedPolicy.saved) {
        return NextResponse.json(
          { error: savedPolicy.reason === "migration-pending" ? EXCUSED_POLICY_MIGRATION_PENDING_MESSAGE : "Turma salva, mas a regra da justificada não foi gravada. Tente salvar de novo.", offer: { ...offer, excusedAttendancePolicy, contextId: body.contextId ?? null } },
          { status: 503 },
        );
      }
      excusedAttendancePolicy = body.excusedAttendancePolicy === "inherit" ? await getExcusedAttendancePolicy("offer", offerId) : body.excusedAttendancePolicy;
    }
    return NextResponse.json({ offer: { ...offer, excusedAttendancePolicy, contextId: body.contextId ?? null } });
  } catch (error) {
    console.error("Error updating course offer:", error);
    return NextResponse.json({ error: "Não foi possível atualizar a oferta." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const offerId = await getOfferId(context);
  if (!offerId) return NextResponse.json({ error: "ID de oferta inválido." }, { status: 400 });
  if (!await canManageCourseOffer(session, offerId)) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const offer = await softDeleteCourseOffer(offerId);
  if (!offer) return NextResponse.json({ error: "Oferta não encontrada ou já arquivada." }, { status: 404 });
  return NextResponse.json({ offer });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const offerId = await getOfferId(context);
  if (!offerId) return NextResponse.json({ error: "ID de oferta inválido." }, { status: 400 });
  const email = session.user.email?.toLowerCase();
  const user = email ? await db.query.users.findFirst({ where: eq(users.email, email) }) : undefined;
  if (!user || !GLOBAL_ROLES.has(user.role)) return NextResponse.json({ error: "Somente administradores podem restaurar ofertas." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  if (body.action !== "restore") return NextResponse.json({ error: "Ação inválida. Use restore." }, { status: 400 });
  const offer = await restoreCourseOffer(offerId);
  if (!offer) return NextResponse.json({ error: "Oferta não encontrada." }, { status: 404 });
  return NextResponse.json({ offer });
}

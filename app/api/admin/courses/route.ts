import { isAdminRole, isSuperadmin, type StoredRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCourses, getTrashCourses, getCourseById, createCourse, updateCourse, softDeleteCourse, restoreCourse, deleteCourse } from "@/lib/db";
import { requireTeacherOrAdmin, canManageCourse } from "@/lib/admin-auth";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { validateCourseTypeFields } from "@/lib/course-types";
import { ESP_AREAS, validateCoursePurposeFields, validatePurposeModality } from "@/lib/course-purposes";
import { classifyCourseContext, COURSE_CONTEXT_IDS, type CourseContextId } from "@/lib/course-contexts";
import { explicitContextId, loadContextAssignments, setContextAssignment } from "@/lib/course-context-server";
import { describeCourseDeletionImpact, getCourseDeletionImpact } from "@/lib/course-deletion-impact";
import { db } from "@/lib/db";
import { adminActivityLogs, courseOffers, courses } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { EXCUSED_POLICY_MIGRATION_PENDING_MESSAGE, getExcusedAttendancePolicies, getExcusedAttendancePolicy, setExcusedAttendancePolicy } from "@/lib/attendance-policy-server";
import { DEFAULT_EXCUSED_ATTENDANCE_POLICY } from "@/lib/attendance-rule";

const coursePayloadSchema = z.object({
  title: z.string().trim().min(1, "O título do curso é obrigatório.").max(255),
  description: z.string().optional().nullable(),
  level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  category: z.string().trim().max(120).optional().nullable(),
  modules: z.number().int().min(0).max(100).optional(),
  instructor: z.string().trim().max(255).optional().nullable(),
  modality: z.string().trim().max(32).optional().nullable(),
  isFree: z.boolean().optional(),
  price: z.number().min(0).max(99999999).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  founderPrice: z.number().positive().max(99999999).nullable().optional(),
  billingPeriod: z.enum(["month", "one_time"]).nullable().optional(),
  minStudents: z.number().int().min(1).max(1000).nullable().optional(),
  maxStudents: z.number().int().min(1).max(1000).nullable().optional(),
  imageUrl: z.string().trim().max(1000).optional().nullable(),
  audioUrl: z.string().trim().max(1000).optional().nullable(),
  videoUrl: z.string().trim().max(1000).optional().nullable(),
  googleDriveLinks: z.union([z.string(), z.array(z.string())]).optional().nullable(),
  classDays: z.string().trim().max(255).optional().nullable(),
  classTime: z.string().trim().max(100).optional().nullable(),
  workloadHours: z.number().int().min(0).max(5000).optional(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  durationType: z.enum(["annual", "semester", "workload", "custom"]).optional(),
  durationValue: z.number().int().positive().max(9999).optional().nullable(),
  durationUnit: z.string().trim().max(24).optional().nullable(),
  maxAbsencePercent: z.number().int().min(0).max(100).optional(),
  excusedAttendancePolicy: z.enum(["absence", "neutral"]).optional(),
  hasUnits: z.boolean().optional(),
  unitCount: z.number().int().min(1).max(100).optional().nullable(),
  gradingScope: z.enum(["course", "unit"]).optional(),
  passingAverage: z.number().min(0).max(10).optional(),
  unitPassingAverages: z.string().max(5000).optional().nullable(),
  courseType: z.number().int().min(1).max(5).optional(),
  externalRedirectUrl: z.string().trim().max(1000).optional().nullable(),
  syncModality: z.enum(["none", "online_individual", "online_group", "presencial"]).optional(),
  // Finalidade pedagógica (migração 0094). Classificar/publicar é da
  // administração (recomendação D14): professor propõe, não grava.
  purpose: z.enum(["tradicional", "fins_especificos"]).nullable().optional(),
  espArea: z.enum(ESP_AREAS.map((area) => area.id) as [string, ...string[]]).nullable().optional(),
  targetOutcome: z.string().trim().max(2000).nullable().optional(),
  syllabus: z.object({
    summary: z.string().trim().max(4000).optional(),
    generalObjectives: z.array(z.string().trim().min(1).max(500)).max(30).optional(),
    expectedOutcome: z.string().trim().max(2000).optional(),
    methodology: z.string().trim().max(8000).optional(),
    assessment: z.string().trim().max(8000).optional(),
    references: z.array(z.string().trim().min(1).max(1000)).max(50).optional(),
    version: z.number().int().min(1).max(10000).optional(),
  }).nullable().optional(),
  // Contexto real explícito (preço/regra). null/vazio = sugestão pelo nome.
  contextId: z.enum(COURSE_CONTEXT_IDS as [CourseContextId, ...CourseContextId[]]).nullable().optional(),
});

const createCourseSchema = coursePayloadSchema.extend({
  title: z.string().trim().min(1, "O título do curso é obrigatório.").max(255),
  level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
});

/**
 * Preço × gratuito precisam concordar: gratuito grava preço 0 e pago
 * exige preço > 0. Só recusa gravar o par contraditório — nunca altera
 * preço existente por conta própria. Na edição parcial, o par efetivo
 * completa com o valor atual do curso.
 */
function priceFreeContradiction(isFree: boolean, price: number) {
  if (isFree && price !== 0) return "Curso gratuito precisa ter preço 0. Zere o preço ou marque o curso como pago.";
  if (!isFree && !(price > 0)) return "Curso pago precisa de preço maior que zero. Informe o preço ou marque o curso como gratuito.";
  return null;
}

/** Professor não recebe links do Drive nem IDs do Stripe na listagem. */
function stripSensitiveCourseFields<T extends Record<string, unknown>>(course: T) {
  const { googleDriveLinks: _drive, stripeProductId: _product, stripePriceId: _price, ...safe } = course;
  return safe;
}

function parsePayload(payload: unknown, partial = false) {
  const parsed = partial ? coursePayloadSchema.partial().safeParse(payload) : createCourseSchema.safeParse(payload);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Os dados do curso são inválidos." };
  }

  const typeError = validateCourseTypeFields(parsed.data);
  if (typeError) return { error: typeError };
  if (!partial) {
    const purposeError = validateCoursePurposeFields(parsed.data) || validatePurposeModality(parsed.data);
    if (purposeError) return { error: purposeError };
  }
  // Na edição parcial, finalidade × área são completadas com o valor
  // atual do curso no PUT antes de validar o par.
  return { data: parsed.data };
}

export async function GET(request: NextRequest) {
  try {
    const admin = await requireTeacherOrAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Não autorizado.", code: "AUTH_REQUIRED" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode");

    // Escopo global só por papel admin/superadmin (auditoria M9): o e-mail
    // do superadmin, sozinho, nunca concede — conta rebaixada a professor
    // volta ao escopo de professor. E professor só lista (inclusive a
    // lixeira) os cursos que gerencia por vínculo explícito, dono/atribuído
    // de oferta (auditoria A4) — nunca pelo nome do instrutor, que é
    // editável no perfil e permitia assumir curso alheio renomeando-se.
    const isGlobal = isAdminRole(admin.user.role);
    const managedCourseIds = isGlobal
      ? null
      : new Set(admin.user.id ? await getTeacherManagedCourseIds(admin.user.id) : []);

    if (mode === "trash") {
      const trash = await getTrashCourses(null);
      const visibleTrash = managedCourseIds
        ? trash.filter((course) => managedCourseIds.has(course.id))
        : trash;
      return NextResponse.json(isGlobal ? visibleTrash : visibleTrash.map((course) => stripSensitiveCourseFields(course as unknown as Record<string, unknown>)));
    }

    const allCourses = await getCourses(null);
    const courses = managedCourseIds
      ? allCourses.filter((course) => managedCourseIds.has(course.id))
      : allCourses;
    const assignments = await loadContextAssignments();
    const policies = await getExcusedAttendancePolicies("course", courses.map((course) => course.id));
    return NextResponse.json(courses.map((course) => {
      const visible = isGlobal ? course : stripSensitiveCourseFields(course as unknown as Record<string, unknown>);
      return {
        ...visible,
        excusedAttendancePolicy: policies.get(course.id) ?? DEFAULT_EXCUSED_ATTENDANCE_POLICY,
        contextId: explicitContextId(assignments, ["course", course.id]),
        suggestedContextId: classifyCourseContext({
          courseTitle: course.title,
          category: course.category,
          modality: course.modality,
        }).id,
      };
    }));
  } catch (error) {
    console.error("Error fetching courses:", error);
    return NextResponse.json({ error: "Não foi possível carregar os cursos.", code: "COURSES_FETCH_FAILED" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireTeacherOrAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Não autorizado.", code: "AUTH_REQUIRED" }, { status: 401 });
    }

    const rawBody = await request.json().catch(() => null);
    const payload = parsePayload(rawBody);
    if (payload.error || !payload.data) return NextResponse.json({ error: payload.error || "Os dados do curso são inválidos.", code: "COURSE_VALIDATION_FAILED" }, { status: 400 });

    const { contextId, excusedAttendancePolicy, ...courseData } = payload.data;
    const isProfessor = admin.user.role === "professor";
    if (!isProfessor && (courseData.isFree !== undefined || courseData.price !== undefined)) {
      const contradiction = priceFreeContradiction(courseData.isFree ?? true, courseData.price ?? 0);
      if (contradiction) return NextResponse.json({ error: contradiction, code: "COURSE_PRICE_FREE_MISMATCH" }, { status: 400 });
    }
    if (!isProfessor && courseData.minStudents != null && courseData.maxStudents != null && courseData.minStudents > courseData.maxStudents) {
      return NextResponse.json({ error: "O mínimo de alunos não pode passar do máximo.", code: "COURSE_VALIDATION_FAILED" }, { status: 400 });
    }
    if (isProfessor) {
      // Classificação de finalidade/plano de curso é da administração (D14).
      delete courseData.purpose;
      delete courseData.espArea;
      delete courseData.targetOutcome;
      delete courseData.syllabus;
      delete courseData.googleDriveLinks;
      delete courseData.courseType;
      delete courseData.modality;
      delete courseData.syncModality;
      delete courseData.externalRedirectUrl;
      delete courseData.status;
      delete courseData.founderPrice;
      delete courseData.billingPeriod;
      delete courseData.minStudents;
      delete courseData.maxStudents;
    }
    // Professor cria curso sem preço definido por ele, sem contexto
    // institucional nem redirecionamento externo; preço/publicação são
    // decisão da administração (a UI não pede preço — nada de zerar em
    // silêncio o valor que ele digitou).
    const courseInput = {
      status: "draft" as const,
      ...courseData,
      ...(isProfessor
        ? {
            instructor: admin.user.name || admin.user.email || "Professor",
            price: 0,
            isFree: true,
            externalRedirectUrl: null,
          }
        : {}),
    } as unknown as Parameters<typeof createCourse>[0];

    if (isProfessor) {
      // Vínculo do criador na MESMA transação: o professor só enxerga/
      // gerencia curso onde é dono ou atribuído de uma oferta
      // (canManageCourse / getTeacherCourses). Criar só o curso gerava um
      // órfão que sumia da lista dele ao recarregar. A oferta nasce
      // rascunho (draft): publicar continua sendo passo da administração.
      if (!admin.user.id) {
        return NextResponse.json({ error: "Não foi possível identificar o professor criador.", code: "COURSE_CREATOR_UNKNOWN" }, { status: 403 });
      }
      const ownerTeacherId = admin.user.id;
      const now = new Date();
      const academicTerm = `${now.getFullYear()}.${now.getMonth() < 6 ? 1 : 2}`;
      const created = await db.transaction(async (tx) => {
        const [course] = await createCourse(courseInput, tx);
        if (!course) throw new Error("Curso não criado.");
        const [offer] = await tx
          .insert(courseOffers)
          .values({
            courseId: course.id,
            offerName: course.title.slice(0, 180),
            academicTerm,
            ownerTeacherId,
            status: "draft",
          })
          .returning({ id: courseOffers.id, status: courseOffers.status });
        if (!offer) throw new Error("Oferta do professor não criada.");
        return { course, offer };
      });
      if (excusedAttendancePolicy !== undefined) {
        const savedCourse = await setExcusedAttendancePolicy("course", created.course.id, excusedAttendancePolicy);
        const savedOffer = await setExcusedAttendancePolicy("offer", created.offer.id, excusedAttendancePolicy);
        if (!savedCourse.saved || !savedOffer.saved) return NextResponse.json({ error: `Curso criado, mas a regra da justificada não foi gravada. ${EXCUSED_POLICY_MIGRATION_PENDING_MESSAGE}`, code: "EXCUSED_POLICY_SAVE_FAILED" }, { status: 503 });
      }
      return NextResponse.json(
        [{ ...stripSensitiveCourseFields(created.course as unknown as Record<string, unknown>), excusedAttendancePolicy: excusedAttendancePolicy ?? DEFAULT_EXCUSED_ATTENDANCE_POLICY, contextId: null, offerId: created.offer.id, offerStatus: created.offer.status }],
        { status: 201 },
      );
    }

    const course = await createCourse(courseInput);
    if (contextId !== undefined) {
      await setContextAssignment({ entityType: "course", entityId: course[0].id, contextId: contextId ?? null, updatedBy: admin.user.id ?? null });
    }
    if (excusedAttendancePolicy !== undefined) {
      const saved = await setExcusedAttendancePolicy("course", course[0].id, excusedAttendancePolicy);
      if (!saved.saved) return NextResponse.json({ error: `Curso criado, mas a regra da justificada não foi gravada. ${EXCUSED_POLICY_MIGRATION_PENDING_MESSAGE}`, code: "EXCUSED_POLICY_SAVE_FAILED" }, { status: 503 });
    }
    return NextResponse.json([{ ...course[0], excusedAttendancePolicy: excusedAttendancePolicy ?? DEFAULT_EXCUSED_ATTENDANCE_POLICY, contextId: contextId ?? null }], { status: 201 });
  } catch (error) {
    console.error("Error creating course:", error);
    return NextResponse.json({ error: "Não foi possível criar o curso.", code: "COURSE_CREATE_FAILED" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const admin = await requireTeacherOrAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Não autorizado.", code: "AUTH_REQUIRED" }, { status: 401 });
    }

    const body = await request.json();
    const id = Number(body?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "O ID do curso é inválido.", code: "COURSE_ID_INVALID" }, { status: 400 });
    }

    const payload = parsePayload(Object.fromEntries(Object.entries(body).filter(([key]) => key !== "id")), true);
    if (payload.error || !payload.data) return NextResponse.json({ error: payload.error || "Os dados do curso são inválidos.", code: "COURSE_VALIDATION_FAILED" }, { status: 400 });

    // Curso inexistente ou na lixeira não finge sucesso: 404 antes de
    // qualquer gravação (getCourseById exclui a lixeira).
    const current = await getCourseById(id);
    if (!current) {
      return NextResponse.json({ error: "Curso não encontrado.", code: "COURSE_NOT_FOUND" }, { status: 404 });
    }

    const allowed = await canManageCourse(admin, id);
    if (!allowed) {
      return NextResponse.json({ error: "Professores só podem gerenciar seus próprios cursos.", code: "COURSE_FORBIDDEN" }, { status: 403 });
    }

    const { contextId, excusedAttendancePolicy, ...courseData } = payload.data;
    const isProfessor = admin.user.role === "professor";
    if (isProfessor) {
      // Professor nunca troca o instrutor nem define preço/contexto/redirect
      // nem classifica finalidade/plano de curso (D14). Campos de preço são
      // IGNORADOS (N3): zerar price/isFree abria o paywall de curso pago
      // gerenciado ao editar qualquer campo. Drive/tipo/modalidade também
      // são da administração.
      delete courseData.instructor;
      delete courseData.purpose;
      delete courseData.espArea;
      delete courseData.targetOutcome;
      delete courseData.syllabus;
      delete courseData.price;
      delete courseData.isFree;
      delete courseData.externalRedirectUrl;
      delete courseData.googleDriveLinks;
      delete courseData.courseType;
      delete courseData.modality;
      delete courseData.syncModality;
      delete courseData.status;
      delete courseData.founderPrice;
      delete courseData.billingPeriod;
      delete courseData.minStudents;
      delete courseData.maxStudents;
    }
    if (!isProfessor && (courseData.purpose !== undefined || courseData.espArea !== undefined || courseData.courseType !== undefined || courseData.syncModality !== undefined)) {
      // Edição parcial: finalidade × área validam juntas com o valor atual.
      const purpose = courseData.purpose !== undefined ? courseData.purpose : current?.purpose ?? null;
      const espArea = courseData.espArea !== undefined ? courseData.espArea : current?.espArea ?? null;
      const purposeError = validateCoursePurposeFields({ purpose, espArea }) || validatePurposeModality({ purpose, courseType: courseData.courseType ?? current?.courseType, syncModality: courseData.syncModality ?? current?.syncModality });
      if (purposeError) {
        return NextResponse.json({ error: purposeError, code: "COURSE_VALIDATION_FAILED" }, { status: 400 });
      }
      courseData.purpose = purpose as typeof courseData.purpose;
      courseData.espArea = (purpose === "fins_especificos" ? espArea : null) as typeof courseData.espArea;
    }
    if (!isProfessor && (courseData.isFree !== undefined || courseData.price !== undefined)) {
      const contradiction = priceFreeContradiction(
        courseData.isFree ?? current.isFree ?? true,
        courseData.price ?? Number(current.price ?? 0),
      );
      if (contradiction) return NextResponse.json({ error: contradiction, code: "COURSE_PRICE_FREE_MISMATCH" }, { status: 400 });
    }
    if (!isProfessor && courseData.syllabus && typeof courseData.syllabus === "object") {
      // Referências/versão do plano não são editadas no formulário:
      // ausentes no payload, preserva as atuais em vez de apagá-las.
      const currentSyllabus = (current.syllabus ?? null) as { references?: string[]; version?: number } | null;
      if (currentSyllabus) {
        courseData.syllabus = {
          ...courseData.syllabus,
          ...(courseData.syllabus.references === undefined && currentSyllabus.references ? { references: currentSyllabus.references } : {}),
          ...(courseData.syllabus.version === undefined && currentSyllabus.version ? { version: currentSyllabus.version } : {}),
        };
      }
    }
    if (!isProfessor) {
      const minStudents = courseData.minStudents !== undefined ? courseData.minStudents : current.minStudents;
      const maxStudents = courseData.maxStudents !== undefined ? courseData.maxStudents : current.maxStudents;
      if (minStudents != null && maxStudents != null && minStudents > maxStudents) return NextResponse.json({ error: "O mínimo de alunos não pode passar do máximo.", code: "COURSE_VALIDATION_FAILED" }, { status: 400 });
    }
    const course = await updateCourse(id, courseData as unknown as Parameters<typeof updateCourse>[1]);
    if (!course[0]) {
      return NextResponse.json({ error: "Curso não encontrado.", code: "COURSE_NOT_FOUND" }, { status: 404 });
    }
    if (!isProfessor && contextId !== undefined) {
      const saved = await setContextAssignment({ entityType: "course", entityId: id, contextId: contextId ?? null, updatedBy: admin.user.id ?? null });
      if (!saved) {
        return NextResponse.json(
          { error: "Curso salvo, mas o contexto explícito não foi gravado. Tente salvar de novo.", code: "COURSE_CONTEXT_SAVE_FAILED" },
          { status: 503 },
        );
      }
    }
    let savedPolicy = await getExcusedAttendancePolicy("course", id);
    if (excusedAttendancePolicy !== undefined) {
      const saved = await setExcusedAttendancePolicy("course", id, excusedAttendancePolicy);
      if (!saved.saved) return NextResponse.json({ error: saved.reason === "migration-pending" ? EXCUSED_POLICY_MIGRATION_PENDING_MESSAGE : "Curso salvo, mas a regra da justificada não foi gravada.", code: "EXCUSED_POLICY_SAVE_FAILED" }, { status: 503 });
      savedPolicy = excusedAttendancePolicy;
    }
    return NextResponse.json([{ ...(isProfessor ? stripSensitiveCourseFields(course[0] as unknown as Record<string, unknown>) : course[0]), excusedAttendancePolicy: savedPolicy, contextId: isProfessor ? null : contextId ?? null }]);
  } catch (error) {
    console.error("Error updating course:", error);
    return NextResponse.json({ error: "Não foi possível atualizar o curso.", code: "COURSE_UPDATE_FAILED" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireTeacherOrAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Não autorizado.", code: "AUTH_REQUIRED" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const permanent = searchParams.get("permanent") === "true";
    const restore = searchParams.get("restore") === "true";

    if (!id) {
      return NextResponse.json({ error: "ID do curso é obrigatório.", code: "COURSE_ID_REQUIRED" }, { status: 400 });
    }

    const courseId = Number(id);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return NextResponse.json({ error: "O ID do curso é inválido.", code: "COURSE_ID_INVALID" }, { status: 400 });
    }

    const allowed = await canManageCourse(admin, courseId, { includeDeleted: restore || permanent });
    if (!allowed) {
      return NextResponse.json({ error: "Professores só podem gerenciar seus próprios cursos.", code: "COURSE_FORBIDDEN" }, { status: 403 });
    }

    if (permanent && !isSuperadmin({ email: admin.user.email, role: admin.user.role as StoredRole })) {
      return NextResponse.json({ error: "A exclusão definitiva de cursos é exclusiva do superadministrador." }, { status: 403 });
    }
    // Estado da lixeira validado no servidor: definitivo/restaurar só a
    // partir da lixeira; mandar de novo para a lixeira não reinicia o
    // prazo de 30 dias nem finge sucesso.
    const [target] = await db.select({ id: courses.id, deletedAt: courses.deletedAt }).from(courses).where(eq(courses.id, courseId)).limit(1);
    if (!target) {
      return NextResponse.json({ error: "Curso não encontrado.", code: "COURSE_NOT_FOUND" }, { status: 404 });
    }
    if ((permanent || restore) && !target.deletedAt) {
      return NextResponse.json({ error: "Este curso não está na lixeira. Mova-o para a lixeira antes de restaurar ou excluir definitivamente.", code: "COURSE_NOT_IN_TRASH" }, { status: 409 });
    }
    if (!permanent && !restore && target.deletedAt) {
      return NextResponse.json({ error: "Este curso já está na lixeira.", code: "COURSE_ALREADY_IN_TRASH" }, { status: 409 });
    }
    if (restore) return NextResponse.json(await restoreCourse(courseId));

    // Curso com aluno/comprador nunca some em silêncio. Lixeira (reversível)
    // exige confirmação reforçada com as contagens; exclusão definitiva é
    // bloqueada enquanto houver matrícula, compra, cortesia ou certificado
    // (enrollments/cortesias cairiam em cascata e compras travariam na FK).
    const impact = await getCourseDeletionImpact(courseId);
    if (permanent && impact.total > 0) {
      return NextResponse.json(
        {
          error: `Exclusão definitiva bloqueada: este curso tem ${describeCourseDeletionImpact(impact)}. Mantenha-o na lixeira ou resolva os vínculos antes.`,
          code: "COURSE_DELETE_BLOCKED_BY_ENROLLMENTS",
          impact,
        },
        { status: 409 },
      );
    }
    if (!permanent && impact.total > 0 && searchParams.get("confirmImpact") !== "true") {
      return NextResponse.json(
        {
          error: `Este curso tem ${describeCourseDeletionImpact(impact)}. Quem está matriculado perde o acesso enquanto ele estiver na lixeira.`,
          code: "COURSE_TRASH_CONFIRM_IMPACT",
          impact,
        },
        { status: 409 },
      );
    }

    const result = permanent ? await deleteCourse(courseId) : await softDeleteCourse(courseId);
    try {
      await db.insert(adminActivityLogs).values({
        userId: admin.user.id || null,
        userEmail: admin.user.email || "admin",
        userName: admin.user.name || "Administrador",
        action: permanent ? "permanent_delete" : "soft_delete",
        targetType: "course",
        targetIds: String(courseId),
        details: impact.total > 0
          ? `Curso ${permanent ? "excluído definitivamente" : "movido para a lixeira com confirmação reforçada"}; vínculos: ${describeCourseDeletionImpact(impact)}.`
          : `Curso ${permanent ? "excluído definitivamente" : "movido para a lixeira"} sem vínculos de aluno.`,
      });
    } catch (logErr) {
      console.error("Erro ao registrar auditoria de exclusão de curso:", logErr);
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("Error deleting course:", error);
    return NextResponse.json({ error: "Não foi possível alterar a lixeira do curso.", code: "COURSE_DELETE_FAILED" }, { status: 500 });
  }
}

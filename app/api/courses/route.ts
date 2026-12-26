import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { courses } from "@/drizzle/schema";
import { isLearnerVisibleCourse } from "@/lib/course-visibility";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import {
  COURSE_PURPOSE_DEFINITIONS,
  deriveDisplayModality,
  DISPLAY_MODALITY_LABELS,
  getEspAreaLabel,
  isCoursePurpose,
  isEspArea,
} from "@/lib/course-purposes";
import { publicCoursePlanSummary, type CoursePlan } from "@/lib/course-layers";

export async function POST(request: Request) {
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso restrito a professores e administradores." }, { status: 403 });
  try {
    const body = await request.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const level = typeof body.level === "string" ? body.level.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    if (title.length < 3 || title.length > 255) return NextResponse.json({ error: "Informe um título de curso entre 3 e 255 caracteres." }, { status: 400 });
    if (!level || level.length > 50) return NextResponse.json({ error: "Informe o nível do curso." }, { status: 400 });
    const course = await db.insert(courses).values({ title, level, description: description || null, category: category || null, instructor: session.user.name || session.user.email || "Anderson Palafoz", isFree: true, price: "0", status: "draft" }).returning({ id: courses.id, title: courses.title, level: courses.level });
    return NextResponse.json({ course: course[0] }, { status: 201 });
  } catch (error) {
    console.error("Error creating course:", error);
    return NextResponse.json({ error: "Não foi possível criar o curso." }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    // Projeção pública: IDs do Stripe, links do Drive, redirecionamento externo
    // e campos internos nunca saem nesta rota sem autenticação.
    const courseList = await db
      .select({
        id: courses.id,
        title: courses.title,
        description: courses.description,
        level: courses.level,
        category: courses.category,
        modules: courses.modules,
        instructor: courses.instructor,
        modality: courses.modality,
        isFree: courses.isFree,
        price: courses.price,
        imageUrl: courses.imageUrl,
        classDays: courses.classDays,
        classTime: courses.classTime,
        workloadHours: courses.workloadHours,
        startDate: courses.startDate,
        endDate: courses.endDate,
        durationType: courses.durationType,
        durationValue: courses.durationValue,
        durationUnit: courses.durationUnit,
        hasUnits: courses.hasUnits,
        unitCount: courses.unitCount,
        courseType: courses.courseType,
        status: courses.status,
        founderPrice: courses.founderPrice,
        billingPeriod: courses.billingPeriod,
        minStudents: courses.minStudents,
        maxStudents: courses.maxStudents,
        syncModality: courses.syncModality,
        purpose: courses.purpose,
        espArea: courses.espArea,
        targetOutcome: courses.targetOutcome,
        syllabus: courses.syllabus,
        createdAt: courses.createdAt,
        updatedAt: courses.updatedAt,
      })
      .from(courses)
      .where(and(isNull(courses.deletedAt), eq(courses.status, "published")))
      .orderBy(asc(courses.id))
      .limit(100);
    // Filtros da vitrine (Fase 5, só etiqueta): finalidade, área ESP e
    // modalidade exibida derivada. Curso não classificado não entra em
    // filtro de finalidade — nada é reclassificado automaticamente.
    const purposeFilter = request.nextUrl.searchParams.get("purpose");
    const espAreaFilter = request.nextUrl.searchParams.get("espArea");
    const modalityFilter = request.nextUrl.searchParams.get("modalidade");
    const visible = courseList
      .filter(isLearnerVisibleCourse)
      .map(({ syllabus, ...course }) => {
        const displayModality = deriveDisplayModality(course);
        return {
          ...course,
          purposeLabel: isCoursePurpose(course.purpose)
            ? COURSE_PURPOSE_DEFINITIONS[course.purpose].label
            : null,
          espAreaLabel: getEspAreaLabel(course.espArea),
          displayModality,
          displayModalityLabel: DISPLAY_MODALITY_LABELS[displayModality],
          // Resumo público do plano de curso; o documento inteiro é interno.
          planSummary: publicCoursePlanSummary((syllabus ?? null) as CoursePlan | null),
        };
      })
      .filter((course) => !purposeFilter || (isCoursePurpose(purposeFilter) && course.purpose === purposeFilter))
      .filter((course) => !espAreaFilter || (isEspArea(espAreaFilter) && course.espArea === espAreaFilter))
      .filter((course) => !modalityFilter || course.displayModality === modalityFilter);
    return NextResponse.json(
      { courses: visible },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
    );
  } catch (error) {
    console.error("Error fetching courses:", error);
    return NextResponse.json(
      { error: "Failed to fetch courses" },
      { status: 500 }
    );
  }
}

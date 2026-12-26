import { isAdminRole } from "@/lib/role-capabilities";
import { NextResponse } from "next/server";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { db } from "@/lib/db";
import { courses, externalClasses, lessons, materials, modules } from "@/drizzle/schema";
import { and, count, eq, inArray, isNotNull, lt } from "drizzle-orm";
import { isLessonTrashContainer } from "@/lib/lesson-module-trash";

/**
 * Contadores da lixeira com o mesmo escopo das listagens: administração
 * vê tudo; professor vê só cursos que gerencia por vínculo explícito,
 * materiais de sua autoria e turmas externas suas. Antes o contador de
 * cursos casava pelo nome do instrutor (editável), o de materiais
 * contava a lixeira inteira para qualquer professor e qualquer erro
 * virava "0" com HTTP 200 — contador zerado fingindo lixeira vazia.
 */
export async function GET() {
  try {
    const admin = await requireTeacherOrAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Escopo global só por papel admin/superadmin (auditoria M9): o e-mail
    // do superadmin, sozinho, nunca concede.
    const isGlobal = isAdminRole(admin.user.role);

    let trashCoursesCount = 0;
    let trashClassesCount = 0;
    let trashMaterialsCount = 0;
    let trashModulesCount = 0;
    let trashLessonsCount = 0;

    if (isGlobal) {
      const [courseRows, classRows, materialRows] = await Promise.all([
        db.select({ total: count() }).from(courses).where(isNotNull(courses.deletedAt)),
        db.select({ total: count() }).from(externalClasses).where(isNotNull(externalClasses.deletedAt)),
        db.select({ total: count() }).from(materials).where(isNotNull(materials.deletedAt)),
      ]);
      trashCoursesCount = courseRows[0]?.total ?? 0;
      trashClassesCount = classRows[0]?.total ?? 0;
      trashMaterialsCount = materialRows[0]?.total ?? 0;
      const trashModuleRows = await db.select().from(modules).where(lt(modules.courseId, 0));
      trashModulesCount = trashModuleRows.filter((row) => !isLessonTrashContainer(row)).length;
      trashLessonsCount = trashModuleRows.length
        ? (await db.select({ total: count() }).from(lessons).where(inArray(lessons.moduleId, trashModuleRows.map((row) => row.id))))[0]?.total ?? 0
        : 0;
    } else {
      const teacherId = admin.user.id;
      if (!teacherId) {
        return NextResponse.json({ error: "Sessão de professor sem identificador." }, { status: 403 });
      }
      const managedCourseIds = await getTeacherManagedCourseIds(teacherId);
      const [courseRows, classRows, materialRows] = await Promise.all([
        managedCourseIds.length > 0
          ? db
              .select({ total: count() })
              .from(courses)
              .where(and(isNotNull(courses.deletedAt), inArray(courses.id, managedCourseIds)))
          : Promise.resolve([{ total: 0 }]),
        db
          .select({ total: count() })
          .from(externalClasses)
          .where(and(isNotNull(externalClasses.deletedAt), eq(externalClasses.teacherId, teacherId))),
        db
          .select({ total: count() })
          .from(materials)
          .where(and(isNotNull(materials.deletedAt), eq(materials.instructorId, teacherId))),
      ]);
      trashCoursesCount = courseRows[0]?.total ?? 0;
      trashClassesCount = classRows[0]?.total ?? 0;
      trashMaterialsCount = materialRows[0]?.total ?? 0;
      const trashCourseIds = managedCourseIds.map((id) => -id);
      const trashModuleRows = trashCourseIds.length
        ? await db.select().from(modules).where(inArray(modules.courseId, trashCourseIds))
        : [];
      trashModulesCount = trashModuleRows.filter((row) => !isLessonTrashContainer(row)).length;
      trashLessonsCount = trashModuleRows.length
        ? (await db.select({ total: count() }).from(lessons).where(inArray(lessons.moduleId, trashModuleRows.map((row) => row.id))))[0]?.total ?? 0
        : 0;
    }

    const totalTrash = trashCoursesCount + trashClassesCount + trashMaterialsCount + trashModulesCount + trashLessonsCount;
    return NextResponse.json({ total: totalTrash, courses: trashCoursesCount, classes: trashClassesCount, materials: trashMaterialsCount, modules: trashModulesCount, lessons: trashLessonsCount });
  } catch (error) {
    console.error("Erro ao computar contagem da lixeira:", error);
    // Erro não é zero: a tela mostra "—"/tentar novamente, nunca finge
    // lixeira vazia.
    return NextResponse.json({ error: "Não foi possível contar os itens da lixeira." }, { status: 500 });
  }
}

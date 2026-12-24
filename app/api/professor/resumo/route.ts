import { isAdminRole } from "@/lib/role-capabilities";
import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { db, getUserByEmail } from "@/lib/db";
import { materialComments, materials, users, externalClasses, externalClassGrades, courses } from "@/drizzle/schema";

export async function GET() {
  try {
    // Exige professor/admin aprovado e não excluído (relido do banco);
    // antes bastava o papel gravado, sem checar aprovação/exclusão.
    const session = await requireTeacherOrAdmin();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Acesso restrito a professores" }, { status: 403 });
    }

    const user = await getUserByEmail(session.user.email);
    if (!user) {
      return NextResponse.json({ error: "Acesso restrito a professores" }, { status: 403 });
    }

    const [courseRows, allComments] = await Promise.all([
      db.select({ id: courses.id }).from(courses).catch(() => []),
      db.select({ 
        id: materialComments.id, 
        content: materialComments.content, 
        createdAt: materialComments.createdAt, 
        materialId: materialComments.materialId, 
        materialTitle: materials.title, 
        materialCourseId: materials.courseId, 
        student: { id: users.id, name: users.name, email: users.email, avatarUrl: users.avatarUrl } 
      })
        .from(materialComments)
        .innerJoin(materials, eq(materialComments.materialId, materials.id))
        .innerJoin(users, eq(materialComments.userId, users.id))
        .where(sql`${materialComments.parentId} IS NULL`)
        .orderBy(desc(materialComments.createdAt))
        .limit(100)
        .catch(() => []),
    ]);

    // Escopo só por vínculo explícito (auditoria A4): dono/atribuído de
    // oferta do curso. Nunca pelo nome do instrutor (editável no perfil) nem
    // pelo nome fixo do dono da plataforma — isso entregava os comentários
    // pendentes (com nome/e-mail do aluno) de todos os cursos a qualquer
    // professor. Sem vínculo, nenhum comentário de curso (fail closed).
    const visibleCourseIds = new Set(
      isAdminRole(user.role)
        ? courseRows.map((course) => course.id)
        : await getTeacherManagedCourseIds(user.id),
    );

    const pendingQuestions = allComments.filter((comment) => 
      (isAdminRole(user.role) || (comment.materialCourseId !== null && visibleCourseIds.has(comment.materialCourseId))) && 
      comment.student.email !== session.user?.email
    ).slice(0, 30);

    const classes = isAdminRole(user.role) 
      ? await db.select().from(externalClasses).catch(() => []) 
      : await db.select().from(externalClasses).where(eq(externalClasses.teacherId, user.id)).catch(() => []);

    const classAverages = await Promise.all(classes.map(async (classItem) => {
      try {
        const grades = await db.select({ score: externalClassGrades.score }).from(externalClassGrades).where(eq(externalClassGrades.externalClassId, classItem.id)).catch(() => []);
        const numericScores = grades.map((grade) => Number(grade.score)).filter((score) => Number.isFinite(score));
        return { 
          id: classItem.id, 
          name: classItem.className, 
          institution: classItem.institution, 
          averageScore: numericScores.length ? Number((numericScores.reduce((sum, score) => sum + score, 0) / numericScores.length).toFixed(2)) : null, 
          gradesCount: numericScores.length 
        };
      } catch {
        return { id: classItem.id, name: classItem.className, institution: classItem.institution, averageScore: null, gradesCount: 0 };
      }
    }));

    return NextResponse.json({ pendingQuestions, classAverages });
  } catch (error) {
    console.error("Erro ao carregar resumo do professor:", error);
    return NextResponse.json({ pendingQuestions: [], classAverages: [], error: "Falha ao carregar resumo do professor" }, { status: 200 });
  }
}

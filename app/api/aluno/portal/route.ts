import { NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import {
  externalStudents,
  externalClasses,
  externalClassGrades,
  externalClassMaterials,
  externalClassAttendance,
} from "@/drizzle/schema";
import { and, eq, isNull, or } from "drizzle-orm";
import { countAttendanceStatuses } from "@/lib/attendance-rule";

export async function GET() {
  try {
    const auth = await requireApprovedUser();
    if (!auth) {
      return NextResponse.json(
        { error: "Acesso restrito a contas aprovadas." },
        { status: 403 },
      );
    }
    const { user } = auth;
    const email = user.email?.toLowerCase().trim();

    // Só registros vinculados a esta conta: userId próprio ou, no legado
    // ainda sem vínculo (userId nulo), e-mail igual ao da conta aprovada.
    // Registro vinculado a outra conta nunca aparece, mesmo com e-mail igual.
    const linkedToUser = email
      ? or(
          eq(externalStudents.userId, user.id),
          and(isNull(externalStudents.userId), eq(externalStudents.email, email)),
        )
      : eq(externalStudents.userId, user.id);

    const studentRecords = await db
      .select({
        id: externalStudents.id,
        name: externalStudents.name,
        socialName: externalStudents.socialName,
        email: externalStudents.email,
        studentIdNumber: externalStudents.studentIdNumber,
        status: externalStudents.status,
        // Uso interno para localizar a turma; não vai na resposta.
        externalClassId: externalStudents.externalClassId,
      })
      .from(externalStudents)
      .where(linkedToUser);

    const enrollments = [];
    for (const { externalClassId, ...student } of studentRecords) {
      const [cls] = await db
        .select({
          id: externalClasses.id,
          institution: externalClasses.institution,
          className: externalClasses.className,
          courseName: externalClasses.courseName,
          academicTerm: externalClasses.academicTerm,
          description: externalClasses.description,
        })
        .from(externalClasses)
        .where(eq(externalClasses.id, externalClassId))
        .limit(1);
      if (!cls) continue;

      const grades = await db
        .select({
          id: externalClassGrades.id,
          assessmentTitle: externalClassGrades.assessmentTitle,
          score: externalClassGrades.score,
          maxScore: externalClassGrades.maxScore,
          feedback: externalClassGrades.feedback,
          createdAt: externalClassGrades.createdAt,
        })
        .from(externalClassGrades)
        .where(eq(externalClassGrades.studentId, student.id));
      const materials = await db
        .select({
          id: externalClassMaterials.id,
          title: externalClassMaterials.title,
          fileUrl: externalClassMaterials.fileUrl,
          description: externalClassMaterials.description,
        })
        .from(externalClassMaterials)
        .where(eq(externalClassMaterials.externalClassId, cls.id));
      const attendanceRows = await db
        .select({ attendanceData: externalClassAttendance.attendanceData })
        .from(externalClassAttendance)
        .where(eq(externalClassAttendance.externalClassId, cls.id));

      // Frequência pela regra única (lib/attendance-rule): justificado
      // conta como falta (decisão de Anderson em 22/12/2026).
      const statuses: unknown[] = [];
      attendanceRows.forEach(att => {
        try {
          const parsed = JSON.parse(att.attendanceData);
          if (parsed[student.id] !== undefined) statuses.push(parsed[student.id]);
        } catch {
          // ignora falha de parse
        }
      });
      const rates = countAttendanceStatuses(statuses);
      const totalClasses = rates.total;
      const presentCount = rates.present + rates.late;
      const attendanceRate = rates.attendancePercent;

      enrollments.push({
        student,
        classItem: cls,
        grades,
        materials,
        attendanceStats: {
          totalClasses,
          presentCount,
          attendanceRate,
        },
      });
    }

    return NextResponse.json({ success: true, enrollments });
  } catch (error) {
    console.error("Erro ao carregar portal do aluno:", error);
    return NextResponse.json({ error: "Erro interno ao carregar dados do aluno." }, { status: 500 });
  }
}

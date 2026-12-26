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
import { attendanceRuleLabel, countAttendanceStatuses } from "@/lib/attendance-rule";
import { getExcusedAttendancePolicy } from "@/lib/attendance-policy-server";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET() {
  try {
    const auth = await requireApprovedUser();
    if (!auth) {
      return NextResponse.json(
        { error: "Acesso restrito a contas aprovadas." },
        { status: 403, headers: NO_STORE },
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
      if (student.status === "inactive") continue;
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
        .where(and(eq(externalClasses.id, externalClassId), isNull(externalClasses.deletedAt)))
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
      const materialRows = await db
        .select({
          id: externalClassMaterials.id,
          title: externalClassMaterials.title,
          description: externalClassMaterials.description,
        })
        .from(externalClassMaterials)
        .where(eq(externalClassMaterials.externalClassId, cls.id));
      // A URL crua do arquivo nunca vai ao cliente: o download passa pela
      // rota autenticada, que confere o vínculo com a turma a cada acesso.
      const materials = materialRows.map((material) => ({
        ...material,
        downloadUrl: `/api/aluno/portal/materials/${material.id}/download`,
      }));
      const attendanceRows = await db
        .select({ attendanceData: externalClassAttendance.attendanceData })
        .from(externalClassAttendance)
        .where(eq(externalClassAttendance.externalClassId, cls.id));

      // Frequência pela regra única, com a política desta turma.
      const statuses: unknown[] = [];
      attendanceRows.forEach(att => {
        try {
          const parsed = JSON.parse(att.attendanceData);
          if (parsed[student.id] !== undefined) statuses.push(parsed[student.id]);
        } catch {
          // ignora falha de parse
        }
      });
      const excusedPolicy = await getExcusedAttendancePolicy("externalClass", cls.id);
      const rates = countAttendanceStatuses(statuses, excusedPolicy);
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
          countedClasses: rates.countedTotal,
          presentCount,
          excusedCount: rates.excused,
          attendanceRate,
          absenceRate: rates.absencePercent,
          excusedPolicy,
          excusedPolicyLabel: attendanceRuleLabel(excusedPolicy),
        },
      });
    }

    return NextResponse.json({ success: true, enrollments }, { headers: NO_STORE });
  } catch (error) {
    console.error("Erro ao carregar portal do aluno:", error);
    return NextResponse.json({ error: "Erro interno ao carregar dados do aluno." }, { status: 500, headers: NO_STORE });
  }
}

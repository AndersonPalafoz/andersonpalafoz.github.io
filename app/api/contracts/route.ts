import { NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/admin-auth";
import { CONTRACT_TEMPLATES, CONTRACT_VERSION, isTeacherRole } from "@/lib/contracts";
import {
  listAllContractCopies,
  listManagedContractCopies,
  listStudentContractCopies,
} from "@/lib/contracts-server";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { isAdminRole } from "@/lib/role-capabilities";
import { isStudentPreview } from "@/lib/role-preview-server";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const auth = await requireApprovedUser();
  if (!auth) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401, headers });
  }
  const preview = await isStudentPreview();
  const teacher = !preview && isTeacherRole(auth.user.role);
  // Escopo: admin/superadmin global; professor só nos cursos que gerencia
  // por vínculo explícito (+ os próprios); aluno só os próprios.
  const copies = !teacher
    ? await listStudentContractCopies(auth.user.id)
    : isAdminRole(auth.user.role)
      ? await listAllContractCopies()
      : await listManagedContractCopies(
          auth.user.id,
          await getTeacherManagedCourseIds(auth.user.id),
        );

  return NextResponse.json(
    {
      version: CONTRACT_VERSION,
      scope: teacher ? "teacher" : "student",
      templates: CONTRACT_TEMPLATES.map(({ key, title, summary, priceReference }) => ({
        key,
        title,
        summary,
        priceReference,
        pdfUrl: `/api/contracts/modelos/${key}/pdf`,
      })),
      copies: copies.map((copy) => ({
        enrollmentId: copy.enrollmentId,
        copyNumber: copy.copyNumber,
        studentName: copy.studentName,
        courseTitle: copy.courseTitle,
        courseLevel: copy.courseLevel,
        modality: copy.modality,
        enrolledAt: copy.enrolledAt.toISOString(),
        status: copy.status,
        priceReference: copy.priceReference,
        pdfUrl: `/api/contracts/${copy.enrollmentId}/pdf`,
      })),
    },
    { headers },
  );
}

import { getServerSession } from "next-auth/next";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { issueCertificateIfEligible } from "@/lib/certificate-service";
import { requireApprovedUser } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

/**
 * Rede de segurança idempotente: a emissão principal acontece no evento de
 * conclusão; esta rota só confere/reutiliza o certificado do próprio aluno.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Faça login para ver o certificado." }, { status: 401 });
    }

    const courseId = Number(new URL(request.url).searchParams.get("courseId"));
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return NextResponse.json({ error: "courseId é obrigatório." }, { status: 400 });
    }

    const auth = await requireApprovedUser();
    if (!auth) {
      return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    }
    const userId = auth.user.id;

    const result = await issueCertificateIfEligible(userId, courseId);
    return NextResponse.json(
      {
        eligible: result.eligible,
        percentage: result.percentage,
        studentName: result.student?.name?.trim() || null,
        courseName: result.course.title,
        issueDate:
          result.certificate?.issuedAt?.toLocaleDateString("pt-BR", {
            timeZone: "America/Bahia",
          }) || null,
        certificateCode: result.certificate?.certificateCode || null,
        certificateUrl: result.certificate
          ? `/api/certificates/${result.certificate.id}/download`
          : null,
        level: result.course.level?.trim() || null,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Error checking certificate:", error);
    return NextResponse.json(
      { error: "Não foi possível verificar o certificado agora." },
      { status: 500 },
    );
  }
}

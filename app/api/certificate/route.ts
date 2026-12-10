import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { issueCertificateIfEligible } from "@/lib/certificate-service";
import { users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const courseId = Number(new URL(request.url).searchParams.get("courseId"));
    if (!Number.isInteger(courseId) || courseId <= 0)
      return NextResponse.json(
        { error: "courseId é obrigatório" },
        { status: 400 }
      );

    const user = session.user.email
      ? await db.query.users.findFirst({
          where: eq(users.email, session.user.email),
        })
      : null;
    const userId = user?.id || Number((session.user as { id?: string }).id);
    if (!Number.isInteger(userId) || userId <= 0)
      return NextResponse.json(
        { error: "Usuário não encontrado" },
        { status: 404 }
      );

    const result = await issueCertificateIfEligible(userId, courseId);
    return NextResponse.json({
      eligible: result.eligible,
      requiresBrandingDecision:
        "requiresBrandingDecision" in result
          ? result.requiresBrandingDecision
          : false,
      percentage: result.percentage,
      studentName: result.student?.name || session.user.name || "Aluno(a)",
      courseName: result.course.title,
      instructor: result.course.instructor || "Anderson Palafoz",
      issueDate:
        result.certificate?.issuedAt?.toLocaleDateString("pt-BR") || null,
      certificateCode: result.certificate?.certificateCode || null,
      // O valor persistido é caminho de objeto no bucket privado; expor
      // só a rota de download autorizada, nunca a URL direta.
      certificateUrl: result.certificate
        ? `/api/certificates/${result.certificate.id}/download`
        : null,
      signedCertificateDownloadUrl: result.certificate?.signedPdfUrl
        ? `/api/certificates/${result.certificate.id}/download`
        : null,
      signatureType: result.certificate?.signatureType || "none",
      signedAt: result.certificate?.signedAt || null,
      workloadHours: result.course.workloadHours ?? null,
      level: result.course.level ?? null,
    });
  } catch (error) {
    console.error("Error generating certificate:", error);
    return NextResponse.json(
      { error: "Não foi possível emitir o certificado agora." },
      { status: 500 }
    );
  }
}

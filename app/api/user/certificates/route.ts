import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getCertificates } from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const user = auth.user;

    const certificates = await getCertificates(user.id);
    return NextResponse.json({
      certificates: certificates.map(certificate => ({
        id: certificate.id,
        issuedAt: certificate.issuedAt,
        level: certificate.level,
        certificateCode: certificate.certificateCode,
        // O valor persistido é caminho de objeto no bucket privado; o
        // cliente baixa pela rota autorizada, nunca pela URL direta.
        certificateUrl: certificate.certificateUrl
          ? `/api/certificates/${certificate.id}/download`
          : null,
        downloadUrl:
          certificate.signedPdfUrl || certificate.certificateUrl
            ? `/api/certificates/${certificate.id}/download`
            : null,
        courseTitle: certificate.course?.title || "Curso",

        signatureType: certificate.signatureType,
        hasSignedPdf: Boolean(certificate.signedPdfUrl),
        certificateTemplateId: certificate.certificateTemplateId ?? null,
        includeSiteBranding: certificate.includeSiteBranding ?? true,
        course: certificate.course
          ? {
              title: certificate.course.title,
              courseType: certificate.course.courseType ?? null,
            }
          : null,
      })),
    });
  } catch (error) {
    console.error("Erro ao carregar certificados do aluno:", error);
    return NextResponse.json(
      { error: "Não foi possível carregar seus certificados." },
      { status: 500 }
    );
  }
}

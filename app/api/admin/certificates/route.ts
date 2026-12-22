import { NextRequest, NextResponse } from "next/server";
import { canManageCourse, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { isTechnicalCourse } from "@/lib/course-visibility";
import { getAllCertificatesForAdmin } from "@/lib/db";
import { getRevokedCertificateIds } from "@/lib/certificate-revocation";

export const dynamic = "force-dynamic";

/**
 * Lista administrativa somente de leitura.
 *
 * Certificados nascem automaticamente na conclusão do curso; não há emissão
 * manual, modelo, prévia, assinatura, exclusão ou exportação nesta rota.
 * Registros antigos continuam listados e baixáveis pela rota protegida.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
    }

    let items = await getAllCertificatesForAdmin();

    if (session.user.role === "professor") {
      const checks = await Promise.all(
        items.map(async certificate => ({
          certificate,
          canManage: await canManageCourse(session, certificate.courseId),
        })),
      );
      items = checks.filter(item => item.canManage).map(item => item.certificate);
    }

    if (new URL(request.url).searchParams.get("view") === "teacher") {
      items = items.filter(
        certificate => !isTechnicalCourse({ title: certificate.course?.title }),
      );
    }

    const revokedIds = await getRevokedCertificateIds(items.map(c => c.id));
    return NextResponse.json(
      {
        success: true,
        certificates: items.map(certificate => {
          const hasPdf = Boolean(certificate.signedPdfUrl || certificate.certificateUrl);
          return {
            id: certificate.id,
            studentName:
              certificate.recipientName?.trim() ||
              certificate.user?.name?.trim() ||
              "Nome não registrado",
            courseTitle: certificate.course?.title?.trim() || "Curso não registrado",
            level: certificate.level?.trim() || null,
            certificateCode: certificate.certificateCode || null,
            issuedAt: certificate.issuedAt?.toISOString() || null,
            hasPdf,
            revoked: revokedIds.has(certificate.id),
            status: revokedIds.has(certificate.id) ? "revoked" : hasPdf ? "available" : "pdf-missing",
            downloadUrl: hasPdf
              ? `/api/certificates/${certificate.id}/download`
              : null,
          };
        }),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Erro ao listar certificados emitidos:", error);
    return NextResponse.json(
      { error: "Não foi possível carregar os certificados emitidos." },
      { status: 500 },
    );
  }
}

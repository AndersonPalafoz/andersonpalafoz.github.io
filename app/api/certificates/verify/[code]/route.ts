import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { certificates, courses, users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import {
  createSignedCertificatePdfUrl,
  createSignedCertificateUrl,
} from "@/lib/learning-storage";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";
import { getCertificateRevocation } from "@/lib/certificate-revocation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    // Verificação pública com limite por IP: código antigo tinha só 32 bits
    // e a rota aceitava tentativas ilimitadas.
    const ip = getRequestIp(request.headers);
    if (!(await allowLimitedRequest("certificate-verify-ip", ip, 60))) {
      return NextResponse.json({ valid: false, error: "Muitas tentativas. Tente novamente mais tarde." }, { status: 429 });
    }
    if (!code) {
      return NextResponse.json({ valid: false, error: "Código de certificado não informado." }, { status: 400 });
    }

    const cert = await db.select({
      id: certificates.id,
      level: certificates.level,
      issuedAt: certificates.issuedAt,
      certificateCode: certificates.certificateCode,
        signedPdfUrl: certificates.signedPdfUrl,
      certificateUrl: certificates.certificateUrl,
      studentName: users.name,
    recipientName: certificates.recipientName,
      courseTitle: courses.title,
    })
      .from(certificates)
      .leftJoin(users, eq(certificates.userId, users.id))
      .leftJoin(courses, eq(certificates.courseId, courses.id))
      .where(eq(certificates.certificateCode, code))
      .limit(1);

    if (cert.length === 0) {
      return NextResponse.json({ valid: false, error: "Certificado não encontrado ou inválido." }, { status: 404 });
    }

    const item = cert[0];
    const revocation = await getCertificateRevocation(item.id);
    if (revocation) {
      return NextResponse.json({
        valid: false,
        revoked: true,
        error: "Este certificado foi revogado e não é mais válido.",
        certificate: {
          studentName: item.recipientName?.trim() || item.studentName?.trim() || "Nome não registrado",
          courseTitle: item.courseTitle?.trim() || "Curso não registrado",
          issuedAt: item.issuedAt,
          certificateCode: item.certificateCode,
          revokedAt: revocation.revokedAt,
        },
      });
    }
    // Verificação pública: o código é a credencial. O PDF oficial está em
    // bucket privado, então a rota devolve URL assinada de curta duração
    // (5 min) em vez do caminho/URL persistido. Sem PDF, null.
    let downloadUrl: string | null = null;
    const storedPdfUrl = item.signedPdfUrl || item.certificateUrl;
    if (storedPdfUrl) {
      try {
        downloadUrl = item.signedPdfUrl
          ? await createSignedCertificateUrl(item.signedPdfUrl)
          : await createSignedCertificatePdfUrl(item.certificateUrl!);
      } catch (error) {
        console.error("Error generating signed certificate URL:", error);
      }
    }
    return NextResponse.json({
      valid: true,
      certificate: {
        id: item.id,
        studentName: item.recipientName?.trim() || item.studentName?.trim() || "Nome não registrado",
        courseTitle: item.courseTitle?.trim() || "Curso não registrado",
        level: item.level,
        issuedAt: item.issuedAt,
        certificateCode: item.certificateCode,
        downloadUrl,
      },
    });
  } catch (error) {
    console.error("Error verifying certificate:", error);
    return NextResponse.json({ valid: false, error: "Erro ao verificar certificado." }, { status: 500 });
  }
}

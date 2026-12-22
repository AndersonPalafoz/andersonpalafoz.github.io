import { eq } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { NextRequest, NextResponse } from "next/server";
import { certificates, users } from "@/drizzle/schema";
import { authOptions } from "@/lib/auth";
import { canManageCourse, type AdminAuthSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { createSignedCertificatePdfUrl, createSignedCertificateUrl } from "@/lib/learning-storage";
import { isSuperAdminRole } from "@/lib/role-capabilities";
import { getCertificateRevocation } from "@/lib/certificate-revocation";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Faça login para baixar este certificado." }, { status: 401 });
    }

    const certificateId = Number((await params).id);
    if (!Number.isInteger(certificateId) || certificateId <= 0) {
      return NextResponse.json({ error: "Certificado inválido." }, { status: 400 });
    }

    const currentUser = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
    if (!currentUser) {
      return NextResponse.json({ error: "Usuário autenticado não encontrado." }, { status: 403 });
    }
    // Conta desativada ou não aprovada não baixa certificados.
    if (currentUser.deletedAt || currentUser.approvalStatus !== "approved") {
      return NextResponse.json({ error: "Sua conta não está ativa para baixar certificados." }, { status: 403 });
    }

    const certificate = await db.query.certificates.findFirst({
      where: eq(certificates.id, certificateId),
    });
    if (!certificate) {
      return NextResponse.json({ error: "Certificado não encontrado." }, { status: 404 });
    }
    const downloadableUrl = certificate.signedPdfUrl || certificate.certificateUrl;
    if (!downloadableUrl) {
      return NextResponse.json({ error: "Este certificado ainda está em criação e não possui um PDF disponível." }, { status: 404 });
    }

    const isOwner = certificate.userId === currentUser.id;
    // Papel global vem do papel no banco, nunca da comparação de e-mail.
    const isGlobalAdmin = currentUser.role === "admin" || isSuperAdminRole(currentUser.role);
    const canManage = !isOwner && currentUser.role === "professor"
      ? await canManageCourse({ user: { id: currentUser.id, email: currentUser.email, name: currentUser.name, role: currentUser.role } } as AdminAuthSession, certificate.courseId)
      : false;

    if (!isOwner && !isGlobalAdmin && !canManage) {
      return NextResponse.json({ error: "Você não tem permissão para baixar este certificado." }, { status: 403 });
    }
    // Certificado revogado não baixa para aluno/professor; a administração
    // mantém o acesso para auditoria.
    if (!isGlobalAdmin && (await getCertificateRevocation(certificate.id))) {
      return NextResponse.json({ error: "Este certificado foi revogado e não está mais disponível." }, { status: 403 });
    }

    // Os dois PDFs estão em buckets privados e recebem URL assinada com
    // expiração. O PDF oficial pode estar persistido como URL pública legada
    // ou como caminho do objeto; ambos seguem a mesma rota e a mesma checagem
    // de autorização antes do redirecionamento.
    const downloadUrl = certificate.signedPdfUrl
      ? await createSignedCertificateUrl(certificate.signedPdfUrl)
      : await createSignedCertificatePdfUrl(certificate.certificateUrl!);
    return NextResponse.redirect(downloadUrl);
  } catch (error) {
    console.error("Erro ao gerar download do certificado assinado:", error);
    return NextResponse.json({ error: "Não foi possível preparar o download do certificado." }, { status: 500 });
  }
}

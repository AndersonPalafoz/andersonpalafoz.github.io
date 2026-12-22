import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { certificates } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { revokeCertificate, unrevokeCertificate } from "@/lib/certificate-revocation";

export const dynamic = "force-dynamic";

/**
 * Revogação de certificado emitido: só administração (admin/superadmin).
 * O registro continua existindo para auditoria; a verificação pública passa
 * a responder inválido e não entrega o PDF. DELETE reativa.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  }
  const certificateId = Number((await params).id);
  if (!Number.isInteger(certificateId) || certificateId <= 0) {
    return NextResponse.json({ error: "Certificado inválido." }, { status: 400 });
  }
  const certificate = await db.query.certificates.findFirst({
    where: eq(certificates.id, certificateId),
    columns: { id: true },
  });
  if (!certificate) {
    return NextResponse.json({ error: "Certificado não encontrado." }, { status: 404 });
  }
  const body = await request.json().catch(() => ({}));
  const reason = typeof body?.reason === "string" ? body.reason.slice(0, 500) : null;
  const revocation = await revokeCertificate({
    certificateId,
    revokedBy: session.user.id,
    reason,
  });
  return NextResponse.json({
    success: true,
    revoked: true,
    revokedAt: revocation.revokedAt,
    message: "Certificado revogado. A verificação pública não o aceita mais.",
  });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  }
  const certificateId = Number((await params).id);
  if (!Number.isInteger(certificateId) || certificateId <= 0) {
    return NextResponse.json({ error: "Certificado inválido." }, { status: 400 });
  }
  await unrevokeCertificate(certificateId);
  return NextResponse.json({
    success: true,
    revoked: false,
    message: "Certificado reativado.",
  });
}

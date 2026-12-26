import { NextResponse, type NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { and, eq, inArray } from "drizzle-orm";
import JSZip from "jszip";
import { authOptions } from "@/lib/auth";
import { canManageCourse, type AdminAuthSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { buildCertificatePdf } from "@/lib/certificate-pdf";
import { createSignedCertificatePdfUrl, createSignedCertificateUrl } from "@/lib/learning-storage";
import { certificates, courses, users } from "@/drizzle/schema";
import { getRevokedCertificateIds } from "@/lib/certificate-revocation";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { readLimitedJsonObject } from "@/lib/api-body";
import { readResponseBytesCapped } from "@/lib/material-download";

const MAX_BATCH_CERTIFICATES = 100;
const MAX_CERTIFICATE_PDF_BYTES = 5 * 1024 * 1024;
const MAX_BATCH_TOTAL_BYTES = 50 * 1024 * 1024;

export const dynamic = "force-dynamic";

type BatchRequest = { certificateIds?: unknown };

type CertificateRow = {
  id: number;
  userId: number | null;
  level: string | null;
  certificateCode: string | null;
  issuedAt: Date | null;
  signedPdfUrl: string | null;
  certificateUrl: string | null;
  studentName: string | null;
  recipientName: string | null;
  courseTitle: string | null;
  courseId: number;
};

function normalizeIds(value: unknown) {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .map(item => (typeof item === "number" ? item : Number(item)))
        .filter(item => Number.isInteger(item) && item > 0),
    ),
  );
}

function isElevatedUser(user: { email?: string | null; role?: string | null }) {
  return user.role === "admin" || user.role === "super_admin";
}

async function readCertificates(ids: number[]): Promise<CertificateRow[]> {
  if (ids.length === 0) return [];
  return db
    .select({
      id: certificates.id,
      userId: certificates.userId,
      level: certificates.level,
      certificateCode: certificates.certificateCode,
      issuedAt: certificates.issuedAt,
      signedPdfUrl: certificates.signedPdfUrl,
      certificateUrl: certificates.certificateUrl,
      studentName: users.name,
      recipientName: certificates.recipientName,
      courseTitle: courses.title,
      courseId: certificates.courseId,
    })
    .from(certificates)
    .leftJoin(users, eq(certificates.userId, users.id))
    .leftJoin(courses, eq(certificates.courseId, courses.id))
    .where(inArray(certificates.id, ids));
}

async function authorizeBatch(
  rows: CertificateRow[],
  currentUser: { id: number; email: string | null; role: string | null },
) {
  const elevated = isElevatedUser(currentUser);
  if (elevated) return true;

  for (const row of rows) {
    if (row.userId === currentUser.id) continue;
    if (currentUser.role !== "professor") return false;
    const teacherSession = { user: currentUser } as AdminAuthSession;
    if (!(await canManageCourse(teacherSession, row.courseId))) return false;
  }
  return true;
}

async function buildZip(rows: CertificateRow[]) {
  const zip = new JSZip();
  const usedNames = new Set<string>();
  let totalBytes = 0;

  for (const row of rows) {
    const title = row.courseTitle?.trim();
    const studentName = row.studentName?.trim() || row.recipientName?.trim();
    if (!title || !studentName || !row.level?.trim() || !row.certificateCode?.trim()) {
      throw new Error(`O certificado ${row.id} não tem dados completos para download.`);
    }
    const baseName = `Certificado_${title.replace(/[^a-zA-Z0-9À-ÿ]+/g, "_").replace(/^_+|_+$/g, "") || "Curso"}`;
    let fileName = `${baseName}_${row.id}.pdf`;
    let suffix = 2;
    while (usedNames.has(fileName)) fileName = `${baseName}_${row.id}_${suffix++}.pdf`;
    usedNames.add(fileName);

    let pdfBytes: Uint8Array;
    const storedPdf = row.signedPdfUrl || row.certificateUrl;
    if (storedPdf) {
      // Preserva exatamente o PDF já emitido, inclusive certificados antigos.
      const signedUrl = row.signedPdfUrl
        ? await createSignedCertificateUrl(row.signedPdfUrl)
        : await createSignedCertificatePdfUrl(row.certificateUrl!);
      const response = await fetch(signedUrl, { cache: "no-store", redirect: "manual" });
      if (!response.ok) throw new Error(`Não foi possível obter o PDF do certificado ${row.id}.`);
      // Teto por arquivo em fluxo: PDF gigante/errado não estoura a memória.
      pdfBytes = await readResponseBytesCapped(response, MAX_CERTIFICATE_PDF_BYTES);
    } else {
      // Registro antigo sem arquivo: regenera somente no modelo único e
      // somente com dados reais já gravados, sem carga horária inventada.
      pdfBytes = await buildCertificatePdf({
        studentName,
        courseTitle: title,
        level: row.level,
        issuedAt: row.issuedAt || new Date(),
        certificateCode: row.certificateCode,
      });
    }
    totalBytes += pdfBytes.byteLength;
    if (totalBytes > MAX_BATCH_TOTAL_BYTES) throw new Error("O lote de certificados excede o limite de 50 MB. Selecione menos certificados.");
    zip.file(fileName, Buffer.from(pdfBytes));
  }

  return zip.generateAsync({ type: "nodebuffer" });
}

async function handleBatch(request: NextRequest, ids: number[]) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Faça login para baixar certificados." }, { status: 401 });

  const currentUser = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
  if (!currentUser || currentUser.deletedAt || currentUser.approvalStatus !== "approved" || currentUser.mustChangePassword) return NextResponse.json({ error: "Usuário autenticado não encontrado." }, { status: 403 });
  if (ids.length > MAX_BATCH_CERTIFICATES) return NextResponse.json({ error: `Selecione no máximo ${MAX_BATCH_CERTIFICATES} certificados por lote.` }, { status: 400 });
  if (!(await allowLimitedRequest("certificates-batch-download-user", String(currentUser.id), 6))) {
    return NextResponse.json({ error: "Muitos downloads em lote em pouco tempo. Tente novamente mais tarde." }, { status: 429 });
  }

  const rows = await readCertificates(ids);
  if (rows.length !== ids.length) return NextResponse.json({ error: "Um ou mais certificados não foram encontrados." }, { status: 404 });
  if (!(await authorizeBatch(rows, currentUser))) return NextResponse.json({ error: "Você não tem permissão para exportar um ou mais certificados selecionados." }, { status: 403 });

  // Revogado não baixa em lote para aluno/professor (admin mantém auditoria),
  // igual ao download individual.
  let downloadable = rows;
  if (!isElevatedUser(currentUser)) {
    const revokedIds = await getRevokedCertificateIds(rows.map(row => row.id));
    downloadable = rows.filter(row => !revokedIds.has(row.id));
    if (downloadable.length === 0) return NextResponse.json({ error: "Este certificado foi revogado e não está mais disponível." }, { status: 403 });
  }

  const zipContent = await buildZip(downloadable);
  const rolePrefix = isElevatedUser(currentUser) || currentUser.role === "professor" ? "certificados-gestao" : "meus-certificados";
  return new NextResponse(new Uint8Array(zipContent), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${rolePrefix}-${Date.now()}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: "Faça login para baixar seus certificados." }, { status: 401 });
    const currentUser = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
    if (!currentUser || currentUser.deletedAt || currentUser.approvalStatus !== "approved" || currentUser.mustChangePassword) return NextResponse.json({ error: "Usuário autenticado não encontrado." }, { status: 403 });
    const rows = await db.select({ id: certificates.id }).from(certificates).where(eq(certificates.userId, currentUser.id));
    if (rows.length === 0) return NextResponse.json({ error: "Nenhum certificado encontrado para download." }, { status: 404 });
    if (rows.length > MAX_BATCH_CERTIFICATES) return NextResponse.json({ error: `Você tem mais de ${MAX_BATCH_CERTIFICATES} certificados. Selecione no máximo ${MAX_BATCH_CERTIFICATES} por lote para baixar.` }, { status: 400 });
    return handleBatch(request, rows.map(row => row.id));
  } catch (error) {
    console.error("Error generating certificates batch download:", error);
    return NextResponse.json({ error: "Erro ao gerar arquivo compactado de certificados." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsedBody = await readLimitedJsonObject(request, 16 * 1024);
    if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    const body = parsedBody.value as BatchRequest;
    const ids = normalizeIds(body.certificateIds);
    if (ids.length === 0) return NextResponse.json({ error: "Selecione ao menos um certificado." }, { status: 400 });
    if (ids.length > MAX_BATCH_CERTIFICATES) return NextResponse.json({ error: `Selecione no máximo ${MAX_BATCH_CERTIFICATES} certificados por lote.` }, { status: 400 });
    return handleBatch(request, ids);
  } catch (error) {
    console.error("Error generating selected certificates batch:", error);
    return NextResponse.json({ error: "Erro ao gerar o lote de certificados selecionado." }, { status: 500 });
  }
}

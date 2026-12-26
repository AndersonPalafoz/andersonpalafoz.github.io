import { NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/admin-auth";
import { canAccessContractCopy, getContractTemplate } from "@/lib/contracts";
import { buildStudentContractCopyPdf } from "@/lib/contract-pdf";
import { getContractCopy, templateKeyForModality } from "@/lib/contracts-server";
import { isStudentPreview } from "@/lib/role-preview-server";
import { parseNumericRouteId } from "@/lib/route-id";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { id } = await params;
  const enrollmentId = parseNumericRouteId(id);
  if (!enrollmentId) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });

  const copy = await getContractCopy(enrollmentId);
  const preview = await isStudentPreview();
  // Cópia de outro aluno responde 404: não confirma existência nem permite enumeração.
  if (
    !copy ||
    !canAccessContractCopy({
      viewerId: auth.user.id,
      viewerRole: auth.user.role,
      ownerId: copy.ownerId,
      previewStudent: preview,
    })
  ) {
    return NextResponse.json({ error: "Não encontrado." }, { status: 404 });
  }

  const template =
    getContractTemplate(templateKeyForModality(copy.modality)) ??
    getContractTemplate("individual-online")!;
  const pdf = await buildStudentContractCopyPdf(copy, template);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="meu-contrato-${copy.copyNumber.toLowerCase()}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

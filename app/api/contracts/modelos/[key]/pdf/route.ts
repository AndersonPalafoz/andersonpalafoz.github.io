import { NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/admin-auth";
import { getContractTemplate } from "@/lib/contracts";
import { buildContractTemplatePdf } from "@/lib/contract-pdf";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { key } = await params;
  const template = getContractTemplate(key);
  if (!template) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });

  const pdf = await buildContractTemplatePdf(template);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="contrato-${template.key}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

import { NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { externalClasses, externalClassMaterials, externalStudents } from "@/drizzle/schema";
import { and, eq, isNull, ne, or } from "drizzle-orm";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * Download de material de turma externa sem expor a URL crua no portal:
 * confere, a cada acesso, conta aprovada + vínculo do aluno com a turma
 * (userId próprio ou e-mail legado sem vínculo), aluno não inativo e
 * turma não excluída. Só redireciona para destino https.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApprovedUser();
  if (!auth) {
    return NextResponse.json({ error: "Acesso restrito a contas aprovadas." }, { status: 403, headers: NO_STORE });
  }
  const materialId = Number((await params).id);
  if (!Number.isInteger(materialId) || materialId <= 0) {
    return NextResponse.json({ error: "Material não encontrado." }, { status: 404, headers: NO_STORE });
  }

  const [material] = await db
    .select({ fileUrl: externalClassMaterials.fileUrl, externalClassId: externalClassMaterials.externalClassId })
    .from(externalClassMaterials)
    .where(eq(externalClassMaterials.id, materialId))
    .limit(1);
  if (!material) {
    return NextResponse.json({ error: "Material não encontrado." }, { status: 404, headers: NO_STORE });
  }

  const [cls] = await db
    .select({ id: externalClasses.id })
    .from(externalClasses)
    .where(and(eq(externalClasses.id, material.externalClassId), isNull(externalClasses.deletedAt)))
    .limit(1);
  if (!cls) {
    return NextResponse.json({ error: "Material não encontrado." }, { status: 404, headers: NO_STORE });
  }

  const { user } = auth;
  const email = user.email?.toLowerCase().trim();
  const linkedToUser = email
    ? or(
        eq(externalStudents.userId, user.id),
        and(isNull(externalStudents.userId), eq(externalStudents.email, email)),
      )
    : eq(externalStudents.userId, user.id);
  const [membership] = await db
    .select({ id: externalStudents.id })
    .from(externalStudents)
    .where(and(
      eq(externalStudents.externalClassId, cls.id),
      ne(externalStudents.status, "inactive"),
      linkedToUser,
    ))
    .limit(1);
  if (!membership) {
    return NextResponse.json({ error: "Material não encontrado." }, { status: 404, headers: NO_STORE });
  }

  let destination: URL;
  try {
    destination = new URL(material.fileUrl);
  } catch {
    return NextResponse.json({ error: "Material indisponível." }, { status: 404, headers: NO_STORE });
  }
  if (destination.protocol !== "https:") {
    return NextResponse.json({ error: "Material indisponível." }, { status: 404, headers: NO_STORE });
  }
  return NextResponse.redirect(destination, { status: 302, headers: NO_STORE });
}

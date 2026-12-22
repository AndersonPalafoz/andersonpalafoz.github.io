import { eq } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { NextRequest, NextResponse } from "next/server";
import { users } from "@/drizzle/schema";
import { authOptions } from "@/lib/auth";
import { issueCertificateIfEligible } from "@/lib/certificate-service";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Rede de segurança idempotente: a emissão principal acontece no evento de
 * conclusão; esta rota só confere/reutiliza o certificado do próprio aluno.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Faça login para ver o certificado." }, { status: 401 });
    }

    const courseId = Number(new URL(request.url).searchParams.get("courseId"));
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return NextResponse.json({ error: "courseId é obrigatório." }, { status: 400 });
    }

    const user = session.user.email
      ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) })
      : null;
    const userId = user?.id || Number((session.user as { id?: string }).id);
    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }

    const result = await issueCertificateIfEligible(userId, courseId);
    return NextResponse.json(
      {
        eligible: result.eligible,
        percentage: result.percentage,
        studentName: result.student?.name?.trim() || null,
        courseName: result.course.title,
        issueDate:
          result.certificate?.issuedAt?.toLocaleDateString("pt-BR", {
            timeZone: "America/Bahia",
          }) || null,
        certificateCode: result.certificate?.certificateCode || null,
        certificateUrl: result.certificate
          ? `/api/certificates/${result.certificate.id}/download`
          : null,
        level: result.course.level?.trim() || null,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Error checking certificate:", error);
    return NextResponse.json(
      { error: "Não foi possível verificar o certificado agora." },
      { status: 500 },
    );
  }
}

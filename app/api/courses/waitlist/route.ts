import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { and, eq, isNull, sql } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { courses, users } from "@/drizzle/schema";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";
import { readLimitedJsonObject } from "@/lib/api-body";

export const dynamic = "force-dynamic";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const ip = getRequestIp(request.headers);
    if (!(await allowLimitedRequest("course-waitlist-ip", ip, 20))) {
      return NextResponse.json(
        { error: "Muitas tentativas. Tente novamente mais tarde." },
        { status: 429 },
      );
    }

    const parsed = await readLimitedJsonObject(request, 4096);
    if (!parsed.ok && parsed.status === 413) {
      return NextResponse.json({ error: parsed.error }, { status: 413 });
    }
    const body = parsed.ok ? parsed.value : null;
    const courseId = Number(body?.courseId);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return NextResponse.json({ error: "ID do curso inválido." }, { status: 400 });
    }

    const session = await getServerSession(authOptions);
    let userId: number | null = null;
    let email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

    if (session?.user?.email) {
      email = session.user.email.trim().toLowerCase();
      const user = await db.query.users.findFirst({ where: eq(users.email, email) });
      if (user) userId = user.id;
    }

    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      return NextResponse.json({ error: "Informe um e-mail válido para receber o aviso." }, { status: 400 });
    }

    if (!(await allowLimitedRequest("course-waitlist-email", email, 5))) {
      return NextResponse.json(
        { error: "Muitas tentativas. Tente novamente mais tarde." },
        { status: 429 },
      );
    }

    const course = await db.query.courses.findFirst({
      columns: { id: true },
      where: and(eq(courses.id, courseId), isNull(courses.deletedAt), eq(courses.status, "published")),
    });
    if (!course) {
      return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
    }

    // Reusa o pool Drizzle existente; abrir um cliente postgres por requisição
    // desperdiçava conexões justamente num endpoint público.
    await db.execute(sql`
      INSERT INTO course_waitlist ("courseId", "userId", email)
      VALUES (${courseId}, ${userId}, ${email})
      ON CONFLICT ("courseId", email) DO NOTHING
    `);

    return NextResponse.json({ success: true, message: "Você será avisado assim que o conteúdo for publicado!" });
  } catch (error) {
    console.error("Erro ao cadastrar na lista de espera:", error);
    return NextResponse.json({ error: "Não foi possível registrar o aviso no momento." }, { status: 500 });
  }
}

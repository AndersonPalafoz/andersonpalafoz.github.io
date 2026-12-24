import {
  canManageCourseOffer,
  canManageExternalClass,
  requireApprovedUser,
  requireTeacherOrAdmin,
} from "@/lib/admin-auth";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  gradeReviewRequests,
  externalClassGrades,
  externalStudents,
  courseOfferStudents,
} from "@/drizzle/schema";
import { readLimitedJsonObject } from "@/lib/api-body";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";

const MAX_BODY_BYTES = 16_384;
const MAX_REASON_LENGTH = 2_000;
const MAX_RESPONSE_LENGTH = 5_000;
// Status gravados na coluna (ver drizzle/schema.ts: gradeReviewRequests).
const REVIEW_STATUSES = new Set(["pending", "reviewed", "accepted", "rejected"]);

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const user = auth.user;

    const parsed = await readLimitedJsonObject(request, MAX_BODY_BYTES, {
      tooLarge: "A solicitação excede o tamanho permitido.",
      invalid: "Formato de solicitação inválido.",
    });
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    }
    const gradeId = Number(parsed.value.gradeId);
    const reason = typeof parsed.value.reason === "string" ? parsed.value.reason.trim() : "";

    if (!Number.isInteger(gradeId) || gradeId <= 0 || !reason || reason.length > MAX_REASON_LENGTH) {
      return NextResponse.json(
        { error: `ID da nota e justificativa (até ${MAX_REASON_LENGTH.toLocaleString("pt-BR")} caracteres) são obrigatórios` },
        { status: 400 }
      );
    }

    if (!(await allowLimitedRequest("grade-review-user", String(user.id), 10))) {
      return NextResponse.json(
        { error: "Limite de solicitações atingido. Tente novamente mais tarde." },
        { status: 429 }
      );
    }

    const [grade] = await db
      .select()
      .from(externalClassGrades)
      .where(eq(externalClassGrades.id, gradeId))
      .limit(1);

    // Dono da nota (M1): só o aluno vinculado à nota — via aluno externo
    // ou via matrícula em oferta — pede revisão. Nota de outro aluno
    // responde como inexistente, sem confirmar que ela existe.
    let isOwner = false;
    if (grade) {
      const [externalStudent] = await db
        .select({ userId: externalStudents.userId })
        .from(externalStudents)
        .where(eq(externalStudents.id, grade.studentId))
        .limit(1);
      isOwner = externalStudent?.userId === user.id;
      if (!isOwner && grade.courseOfferStudentId) {
        const [offerStudent] = await db
          .select({ userId: courseOfferStudents.userId })
          .from(courseOfferStudents)
          .where(eq(courseOfferStudents.id, grade.courseOfferStudentId))
          .limit(1);
        isOwner = offerStudent?.userId === user.id;
      }
    }
    if (!grade || !isOwner) {
      return NextResponse.json({ error: "Avaliação não encontrada" }, { status: 404 });
    }

    await db.insert(gradeReviewRequests).values({
      gradeId,
      userId: user.id,
      reason,
      status: "pending",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error submitting grade review request:", error);
    return NextResponse.json({ error: "Falha ao enviar solicitação de revisão" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const teacherSession = await requireTeacherOrAdmin();
    if (!teacherSession) {
      return NextResponse.json({ error: "Acesso restrito" }, { status: 403 });
    }

    const parsed = await readLimitedJsonObject(request, MAX_BODY_BYTES, {
      tooLarge: "A solicitação excede o tamanho permitido.",
      invalid: "Formato de solicitação inválido.",
    });
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    }
    const requestId = Number(parsed.value.requestId);
    const status = typeof parsed.value.status === "string" ? parsed.value.status.trim() : "";
    const rawResponse = parsed.value.professorResponse;
    const professorResponse =
      rawResponse === undefined || rawResponse === null
        ? null
        : typeof rawResponse === "string"
          ? rawResponse.trim() || null
          : undefined;

    if (
      !Number.isInteger(requestId) ||
      requestId <= 0 ||
      !REVIEW_STATUSES.has(status) ||
      professorResponse === undefined ||
      (professorResponse !== null && professorResponse.length > MAX_RESPONSE_LENGTH)
    ) {
      return NextResponse.json(
        {
          error: `Informe a solicitação, um status válido (${[...REVIEW_STATUSES].join(", ")}) e resposta de até ${MAX_RESPONSE_LENGTH.toLocaleString("pt-BR")} caracteres.`,
        },
        { status: 400 }
      );
    }

    if (
      !(await allowLimitedRequest(
        "grade-review-response-user",
        String(teacherSession.user.id ?? teacherSession.user.email ?? "unknown"),
        30
      ))
    ) {
      return NextResponse.json(
        { error: "Limite de respostas atingido. Tente novamente mais tarde." },
        { status: 429 }
      );
    }

    const [reviewRequest] = await db
      .select()
      .from(gradeReviewRequests)
      .where(eq(gradeReviewRequests.id, requestId))
      .limit(1);
    if (!reviewRequest) {
      return NextResponse.json({ error: "Solicitação não encontrada" }, { status: 404 });
    }

    const [grade] = await db
      .select()
      .from(externalClassGrades)
      .where(eq(externalClassGrades.id, reviewRequest.gradeId))
      .limit(1);
    if (!grade) {
      return NextResponse.json({ error: "Avaliação não encontrada" }, { status: 404 });
    }

    // Vínculo (M1): professor só responde pedido da turma/oferta que
    // gerencia; admin passa nas duas guardas (papel relido do banco).
    const allowed =
      (await canManageExternalClass(teacherSession, grade.externalClassId)) ||
      (grade.offerId ? await canManageCourseOffer(teacherSession, grade.offerId) : false);
    if (!allowed) {
      return NextResponse.json({ error: "Sem permissão nesta turma." }, { status: 403 });
    }

    await db
      .update(gradeReviewRequests)
      .set({
        status,
        professorResponse,
        updatedAt: new Date(),
      })
      .where(eq(gradeReviewRequests.id, requestId));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating grade review request:", error);
    return NextResponse.json({ error: "Falha ao atualizar solicitação" }, { status: 500 });
  }
}

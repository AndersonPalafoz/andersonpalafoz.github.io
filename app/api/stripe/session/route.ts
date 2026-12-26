import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { requireApprovedUser } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { courses, enrollments, materials } from "@/drizzle/schema";
import { getStripe } from "@/lib/stripe";
import { projectCourseForReceipt } from "@/lib/course-projection";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    const sessionId = new URL(request.url).searchParams.get("session_id");
    if (!sessionId) return NextResponse.json({ error: "Sessão de pagamento ausente." }, { status: 400 });

    // Dado privado de compra: só conta aprovada e não excluída.
    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Acesso restrito a contas aprovadas." }, { status: 403 });
    const { user } = auth;
    const stripeSession = await getStripe().checkout.sessions.retrieve(sessionId);
    if (stripeSession.metadata?.user_id !== String(user.id)) return NextResponse.json({ error: "Sessão não pertence a este usuário." }, { status: 403 });

    const courseId = Number(stripeSession.metadata?.course_id);
    const course = Number.isInteger(courseId) ? await db.query.courses.findFirst({ where: eq(courses.id, courseId) }) : null;
    const enrollment = course ? await db.query.enrollments.findFirst({ where: and(eq(enrollments.courseId, course.id), eq(enrollments.userId, user.id)) }) : null;
    const materialId = Number(stripeSession.metadata?.material_id);
    const material = Number.isInteger(materialId) && materialId > 0
      ? await db.query.materials.findFirst({ where: eq(materials.id, materialId) })
      : null;
    return NextResponse.json({
      // Confirmação discriminada (CDC): subtotal, desconto de cupom,
      // impostos e total vêm da sessão Stripe, nunca recalculados aqui.
      session: {
        id: stripeSession.id,
        paymentStatus: stripeSession.payment_status,
        status: stripeSession.status,
        amountSubtotal: stripeSession.amount_subtotal,
        amountDiscount: stripeSession.total_details?.amount_discount ?? null,
        amountTax: stripeSession.total_details?.amount_tax ?? null,
        amountTotal: stripeSession.amount_total,
        currency: stripeSession.currency,
      },
      course: projectCourseForReceipt(course),
      material: material ? { id: material.id, title: material.title } : null,
      enrollment: enrollment ? { id: enrollment.id, courseId: enrollment.courseId, status: enrollment.status } : null,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Stripe session error:", error);
    return NextResponse.json({ error: "Não foi possível consultar o pagamento." }, { status: 500 });
  }
}

import { SUPER_ADMIN_EMAIL } from "@/lib/role-capabilities";
import { NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { courses, enrollments, users } from "@/drizzle/schema";
import { ADMIN_AUDIT_ACTIONS, logAdminActivity } from "@/lib/admin-audit";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { mirrorOfferStudentStatus } from "@/lib/enrollment-sync";
import { ensureEnrollmentCancelledStatus } from "@/lib/enrollment-status-schema";


function parsePositiveInteger(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function serializeEnrollment(row: {
  enrollment: typeof enrollments.$inferSelect;
  student: Pick<typeof users.$inferSelect, "id" | "name" | "email" | "approvalStatus">;
  course: Pick<typeof courses.$inferSelect, "id" | "title" | "level">;
}) {
  return {
    id: row.enrollment.id,
    userId: row.enrollment.userId,
    courseId: row.enrollment.courseId,
    progress: row.enrollment.progress,
    status: row.enrollment.status,
    enrolledAt: row.enrollment.enrolledAt,
    completedAt: row.enrollment.completedAt,
    student: {
      id: row.student.id,
      name: row.student.name,
      email: row.student.email,
      approvalStatus: row.student.approvalStatus,
    },
    course: {
      id: row.course.id,
      title: row.course.title,
      level: row.course.level,
    },
  };
}

// GET /api/admin/enrollments - dados para o painel de matrículas.
export async function GET() {
  try {
    const session = await requireSuperAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso restrito ao super-admin." }, { status: 403 });
    }

    const [students, availableCourses, enrollmentRows] = await Promise.all([
      db.select({
        id: users.id,
        name: users.name,
        email: users.email,
        approvalStatus: users.approvalStatus,
      })
        .from(users)
        .where(and(eq(users.role, "user"), isNull(users.deletedAt)))
        .orderBy(users.name),
      db.select({
        id: courses.id,
        title: courses.title,
        level: courses.level,
      })
        .from(courses)
        .where(isNull(courses.deletedAt))
        .orderBy(courses.title),
      db.select({
        enrollment: enrollments,
        student: { id: users.id, name: users.name, email: users.email, approvalStatus: users.approvalStatus },
        course: { id: courses.id, title: courses.title, level: courses.level },
      })
        .from(enrollments)
        .innerJoin(users, eq(enrollments.userId, users.id))
        .innerJoin(courses, eq(enrollments.courseId, courses.id))
        .orderBy(desc(enrollments.enrolledAt)),
    ]);

    return NextResponse.json({
      students,
      courses: availableCourses,
      enrollments: enrollmentRows.map(serializeEnrollment),
    });
  } catch (error) {
    console.error("Erro ao carregar matrículas administrativas:", error);
    return NextResponse.json({ error: "Não foi possível carregar os dados de matrícula." }, { status: 500 });
  }
}

// POST /api/admin/enrollments - cria matrícula ou reativa uma matrícula cancelada.
export async function POST(request: Request) {
  try {
    const session = await requireSuperAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso restrito ao super-admin." }, { status: 403 });
    }

    // Enum de produção pode não ter 'cancelled' (migração 0013 não
    // aplicada): garante antes de comparar/gravar esse status.
    await ensureEnrollmentCancelledStatus();
    const body = await request.json();
    const userId = parsePositiveInteger(body?.userId);
    const courseId = parsePositiveInteger(body?.courseId);

    if (!userId || !courseId) {
      return NextResponse.json({ error: "Selecione um aluno e um curso válidos." }, { status: 400 });
    }

    const [student, course] = await Promise.all([
      db.query.users.findFirst({ where: and(eq(users.id, userId), isNull(users.deletedAt)) }),
      db.query.courses.findFirst({ where: and(eq(courses.id, courseId), isNull(courses.deletedAt)) }),
    ]);

    if (!student || student.role !== "user") {
      return NextResponse.json({ error: "Aluno não encontrado ou não disponível para matrícula." }, { status: 404 });
    }

    // Aluno recusado não entra: aprovação recusada bloqueia matrícula e
    // reativação até a situação da conta mudar.
    if (student.approvalStatus === "rejected") {
      return NextResponse.json({ error: "Este aluno foi recusado e não pode ser matriculado. Reveja a aprovação da conta antes de matricular." }, { status: 403 });
    }

    if (!course) {
      return NextResponse.json({ error: "Curso não encontrado ou arquivado." }, { status: 404 });
    }

    const existing = await db.query.enrollments.findFirst({
      where: and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)),
    });

    let enrollment;
    let action: (typeof ADMIN_AUDIT_ACTIONS)[keyof typeof ADMIN_AUDIT_ACTIONS] = ADMIN_AUDIT_ACTIONS.CREATE;

    if (existing && existing.status !== "cancelled") {
      return NextResponse.json({ error: "Este aluno já está matriculado neste curso." }, { status: 409 });
    }

    // Reativar preserva progresso e conclusão: desvincular/reativar não
    // apaga o histórico que o modal promete manter.
    enrollment = await db.transaction(async (tx) => {
      const rows = existing
        ? await tx.update(enrollments)
            .set({ status: "active", enrolledAt: new Date() })
            .where(eq(enrollments.id, existing.id))
            .returning()
        : await tx.insert(enrollments)
            .values({ userId, courseId, status: "active", progress: 0, enrolledAt: new Date() })
            .returning();
      await mirrorOfferStudentStatus(tx, { userId, courseId, status: "active" });
      return rows;
    });
    if (existing) action = ADMIN_AUDIT_ACTIONS.RESTORE;

    await logAdminActivity({
      adminEmail: session.user?.email || SUPER_ADMIN_EMAIL,
      action,
      targetName: student.name,
      targetEmail: student.email,
      details: `${action === ADMIN_AUDIT_ACTIONS.RESTORE ? "Matrícula reativada" : "Aluno matriculado"} no curso "${course.title}".`,
    });

    return NextResponse.json({ enrollment: enrollment[0], message: existing ? "Matrícula reativada com o progresso preservado." : "Aluno matriculado com sucesso." }, { status: existing ? 200 : 201 });
  } catch (error) {
    console.error("Erro ao criar matrícula administrativa:", error);
    return NextResponse.json({ error: "Não foi possível concluir a matrícula." }, { status: 500 });
  }
}

// DELETE /api/admin/enrollments - cancela a matrícula sem apagar o histórico.
export async function DELETE(request: Request) {
  try {
    const session = await requireSuperAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso restrito ao super-admin." }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    // DELETE com corpo pode ser descartado por proxy/navegador: a query
    // string é o caminho principal e o corpo fica como compatibilidade.
    const enrollmentId = parsePositiveInteger(new URL(request.url).searchParams.get("enrollmentId") ?? body?.enrollmentId);
    if (!enrollmentId) {
      return NextResponse.json({ error: "Matrícula inválida." }, { status: 400 });
    }

    const row = await db.select({
        enrollment: enrollments,
        student: { id: users.id, name: users.name, email: users.email, approvalStatus: users.approvalStatus },
        course: { id: courses.id, title: courses.title, level: courses.level },
      })
      .from(enrollments)
      .innerJoin(users, eq(enrollments.userId, users.id))
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .where(eq(enrollments.id, enrollmentId))
      .limit(1);

    if (row.length === 0) {
      return NextResponse.json({ error: "Matrícula não encontrada." }, { status: 404 });
    }

    if (row[0].enrollment.status === "cancelled") {
      // Idempotente: repetir o desvincular (toque duplo, retry) confirma
      // o estado em vez de acusar erro e travar a exclusão do curso.
      return NextResponse.json({ enrollment: row[0].enrollment, message: "Aluno já estava desvinculado deste curso." });
    }

    // Fora da transação de propósito: ALTER TYPE ... ADD VALUE não pode
    // rodar na mesma transação que usa o valor novo.
    await ensureEnrollmentCancelledStatus();
    const cancelled = await db.transaction(async (tx) => {
      const rows = await tx.update(enrollments)
        .set({ status: "cancelled" })
        .where(eq(enrollments.id, enrollmentId))
        .returning();
      await mirrorOfferStudentStatus(tx, {
        userId: row[0].enrollment.userId,
        courseId: row[0].enrollment.courseId,
        status: "cancelled",
      });
      return rows;
    });

    await logAdminActivity({
      adminEmail: session.user?.email || SUPER_ADMIN_EMAIL,
      action: ADMIN_AUDIT_ACTIONS.SOFT_DELETE,
      targetName: row[0].student.name,
      targetEmail: row[0].student.email,
      details: `Matrícula desvinculada do curso "${row[0].course.title}" sem apagar o histórico.`,
    });

    return NextResponse.json({ enrollment: cancelled[0], message: "Aluno desvinculado do curso com sucesso." });
  } catch (error) {
    console.error("Erro ao desvincular matrícula administrativa:", error);
    return NextResponse.json({ error: "Não foi possível desvincular a matrícula." }, { status: 500 });
  }
}

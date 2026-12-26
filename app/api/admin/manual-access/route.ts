import { NextRequest, NextResponse } from "next/server";
import { and, asc, count, desc, eq, gt, ilike, isNull, or } from "drizzle-orm";
import { requireSuperAdminUser } from "@/lib/superadmin-user";
import { db } from "@/lib/db";
import { displayGrantReason, escapeIlikeTerm, MANUAL_ACCESS_REASON_MAX, manualAccessSource } from "@/lib/manual-access";
import { readLimitedJsonObject } from "@/lib/api-body";
import { isCourseFree } from "@/lib/course-pricing";
import {
  adminAuditLogs,
  coursePurchases,
  courses,
  enrollments,
  manualAccessGrants,
  materials,
  users,
} from "@/drizzle/schema";

/**
 * Cortesia (liberação manual de conteúdo pago):
 * - só o superadministrador libera/revoga (portão no servidor);
 * - a cortesia é permanente até ser revogada aqui — sem expiração;
 * - compra paga (Stripe) nunca é revogada nesta tela;
 * - revogar curso cancela a matrícula da cortesia quando nenhuma compra
 *   cumprida ou oferta sustenta o acesso (ver DELETE em [id]/route.ts).
 */

export async function GET(request: NextRequest) {
  try {
    const admin = await requireSuperAdminUser();
    if (!admin) return NextResponse.json({ error: "Acesso restrito ao super administrador." }, { status: 403 });

    const userQuery = request.nextUrl.searchParams.get("userQuery")?.trim().slice(0, 120) || "";
    const studentFilter = and(
      isNull(users.deletedAt),
      eq(users.approvalStatus, "approved"),
      eq(users.role, "user"),
      userQuery
        ? or(ilike(users.name, `%${escapeIlikeTerm(userQuery)}%`), ilike(users.email, `%${escapeIlikeTerm(userQuery)}%`))
        : undefined,
    );

    const [grantRows, studentRows, courseRows, materialRows] = await Promise.all([
      db
        .select({
          id: manualAccessGrants.id,
          userId: manualAccessGrants.userId,
          userName: users.name,
          userEmail: users.email,
          courseId: manualAccessGrants.courseId,
          courseTitle: courses.title,
          materialId: manualAccessGrants.materialId,
          materialTitle: materials.title,
          reason: manualAccessGrants.reason,
          createdAt: manualAccessGrants.createdAt,
        })
        .from(manualAccessGrants)
        .innerJoin(users, eq(manualAccessGrants.userId, users.id))
        .leftJoin(courses, eq(manualAccessGrants.courseId, courses.id))
        .leftJoin(materials, eq(manualAccessGrants.materialId, materials.id))
        .orderBy(desc(manualAccessGrants.createdAt))
        .limit(100),
      db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(studentFilter)
        .orderBy(asc(users.name), asc(users.email))
        .limit(300),
      // Só conteúdo pago: curso gratuito já é público para leitura.
      db
        .select({ id: courses.id, title: courses.title, price: courses.price, isFree: courses.isFree })
        .from(courses)
        .where(and(isNull(courses.deletedAt), gt(courses.price, "0")))
        .orderBy(asc(courses.title)),
      // Só material não público e não excluído. Não selecionar `price`:
      // a coluna depende de migração e a lista não precisa dela.
      db
        .select({ id: materials.id, title: materials.title, isPublic: materials.isPublic })
        .from(materials)
        .where(and(isNull(materials.deletedAt), eq(materials.isPublic, false)))
        .orderBy(asc(materials.title))
        .limit(300),
    ]);

    const grants = grantRows.map((grant) => ({
      ...grant,
      source: manualAccessSource(grant.reason),
      reason: displayGrantReason(grant.reason),
    }));

    // Diagnóstico do estado vazio: sem estas contagens, "nenhum curso"
    // tanto pode ser catálogo todo gratuito quanto erro de carga, e a
    // tela não tinha como explicar a diferença para o superadmin.
    const [grantTotal, studentTotal, courseTotal, materialTotal] = await Promise.all([
      db.select({ total: count() }).from(manualAccessGrants),
      db.select({ total: count() }).from(users).where(and(isNull(users.deletedAt), eq(users.approvalStatus, "approved"), eq(users.role, "user"))),
      db.select({ total: count() }).from(courses).where(isNull(courses.deletedAt)),
      db.select({ total: count() }).from(materials).where(and(isNull(materials.deletedAt), eq(materials.isPublic, false))),
    ]);
    const meta = {
      grantsTotal: grantTotal[0]?.total ?? 0,
      grantsShown: grants.length,
      grantsLimit: 100,
      eligibleStudentsTotal: studentTotal[0]?.total ?? 0,
      coursesTotal: courseTotal[0]?.total ?? 0,
      paidCoursesTotal: courseRows.length,
      nonPublicMaterialsTotal: materialTotal[0]?.total ?? 0,
      materialsShown: materialRows.length,
      materialsLimit: 300,
    };

    return NextResponse.json({ grants, users: studentRows, courses: courseRows, materials: materialRows, meta });
  } catch (error) {
    console.error("Erro ao carregar concessões manuais de acesso:", error);
    return NextResponse.json({ error: "Não foi possível carregar as concessões de acesso." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireSuperAdminUser();
    if (!admin) return NextResponse.json({ error: "Acesso restrito ao super administrador." }, { status: 403 });

    const parsedBody = await readLimitedJsonObject(request, 8192, { invalid: "Dados da liberação inválidos." });
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    }
    const body = parsedBody.value;
    const userId = Number(body.userId);
    const courseId = body.courseId ? Number(body.courseId) : null;
    const materialId = body.materialId ? Number(body.materialId) : null;
    const reason = String(body.reason || "").trim();

    if (!Number.isInteger(userId) || userId < 1) return NextResponse.json({ error: "Selecione um aluno válido." }, { status: 400 });
    if ((courseId !== null && (!Number.isInteger(courseId) || courseId < 1)) || (materialId !== null && (!Number.isInteger(materialId) || materialId < 1))) {
      return NextResponse.json({ error: "Selecione um curso ou material válido." }, { status: 400 });
    }
    if (!courseId && !materialId) return NextResponse.json({ error: "Selecione um curso ou um material para liberar." }, { status: 400 });
    if (courseId && materialId) return NextResponse.json({ error: "Selecione apenas um item por vez (curso ou material)." }, { status: 400 });
    if (reason.length < 3) return NextResponse.json({ error: "Informe uma justificativa válida para a liberação." }, { status: 400 });
    if (reason.length > MANUAL_ACCESS_REASON_MAX) return NextResponse.json({ error: `Justificativa longa demais (máximo de ${MANUAL_ACCESS_REASON_MAX} caracteres). Resuma o motivo da cortesia.` }, { status: 400 });

    const targetUser = await db.query.users.findFirst({ where: eq(users.id, userId) });
    if (!targetUser || targetUser.deletedAt) {
      return NextResponse.json({ error: "Aluno destinatário não encontrado." }, { status: 404 });
    }
    if (targetUser.approvalStatus !== "approved") {
      return NextResponse.json(
        { error: "Este aluno ainda não tem a conta aprovada. Aprove o cadastro antes de liberar a cortesia, senão o acesso não funciona." },
        { status: 409 },
      );
    }
    if (targetUser.role !== "user") {
      return NextResponse.json(
        { error: "Professor e administrador já têm acesso pelo papel. Cortesia é só para aluno." },
        { status: 409 },
      );
    }

    if (courseId) {
      const course = await db.query.courses.findFirst({ where: eq(courses.id, courseId) });
      if (!course || course.deletedAt) return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
      if (isCourseFree(course)) {
        return NextResponse.json({ error: "Este curso já é gratuito. Não precisa de cortesia." }, { status: 409 });
      }
      const purchase = await db.query.coursePurchases.findFirst({
        where: and(eq(coursePurchases.userId, userId), eq(coursePurchases.courseId, courseId)),
      });
      if (purchase?.fulfilledAt) {
        return NextResponse.json({ error: "Este aluno já comprou o curso. O acesso dele é por compra, não precisa de cortesia." }, { status: 409 });
      }
    } else if (materialId) {
      const material = await db.query.materials.findFirst({ where: eq(materials.id, materialId) });
      if (!material || material.deletedAt) return NextResponse.json({ error: "Material não encontrado." }, { status: 404 });
      if (material.isPublic) {
        return NextResponse.json({ error: "Este material já é público. Não precisa de cortesia." }, { status: 409 });
      }
    }

    const existingGrant = await db.query.manualAccessGrants.findFirst({
      where: courseId
        ? and(eq(manualAccessGrants.userId, userId), eq(manualAccessGrants.courseId, courseId))
        : and(eq(manualAccessGrants.userId, userId), eq(manualAccessGrants.materialId, materialId as number)),
    });
    if (existingGrant) {
      const message = manualAccessSource(existingGrant.reason) === "compra"
        ? "Este aluno já tem acesso por compra paga. Nada a liberar."
        : "Este aluno já tem esta cortesia liberada. Para retirar, use Revogar no histórico.";
      return NextResponse.json({ error: message }, { status: 409 });
    }

    const grant = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(manualAccessGrants)
        .values({ userId, courseId, materialId, grantedBy: admin.id, reason })
        .returning();

      if (courseId) {
        const existingEnrollment = await tx.query.enrollments.findFirst({
          where: and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)),
        });
        if (!existingEnrollment) {
          await tx.insert(enrollments).values({ userId, courseId, progress: 0, status: "active" });
        } else if (existingEnrollment.status === "cancelled" || existingEnrollment.status === "paused") {
          // Cortesia nova reativa a matrícula cancelada numa revogação anterior,
          // preservando progresso e histórico. Concluída continua concluída.
          await tx
            .update(enrollments)
            .set({ status: "active" })
            .where(eq(enrollments.id, existingEnrollment.id));
        }
      }

      await tx.insert(adminAuditLogs).values({
        adminEmail: admin.email || "superadministrador",
        action: "manual_access_grant",
        targetName: targetUser.name,
        targetEmail: targetUser.email,
        details: JSON.stringify({ grantId: inserted.id, userId, courseId, materialId, reason, source: "cortesia", permanent: true }),
      });

      return inserted;
    });

    return NextResponse.json(
      { grant, message: "Cortesia liberada. Ela vale até você revogar nesta tela." },
      { status: 201 },
    );
  } catch (error) {
    console.error("Erro ao conceder cortesia de acesso:", error);
    return NextResponse.json({ error: "Não foi possível liberar a cortesia. Tente novamente." }, { status: 500 });
  }
}

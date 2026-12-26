import { isAdminRole } from "@/lib/role-capabilities";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { enrollments, courses, users, courseOffers, courseOfferStudents, coursePurchases, manualAccessGrants } from "@/drizzle/schema";
import { eq, and } from "drizzle-orm";
import { NextResponse } from "next/server";
import { notifyStudentAndTeacher } from "@/lib/email";
import { CLOSED_ENROLLMENT_MESSAGE, closedSelfEnrollmentContext } from "@/lib/course-contexts";
import { explicitContextId, loadContextAssignments } from "@/lib/course-context-server";
import { projectCourseForLearner } from "@/lib/course-projection";
import { isCourseFree } from "@/lib/course-pricing";

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json(
        { error: "Não autenticado" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const courseId = Number(body.courseId);
    const offerId = body.offerId === undefined || body.offerId === null || body.offerId === "" ? null : Number(body.offerId);

    if (!Number.isInteger(courseId) || courseId <= 0) {
      return NextResponse.json(
        { error: "courseId é obrigatório" },
        { status: 400 }
      );
    }

    // Buscar usuário pelo email
    const user = await db
      .select()
      .from(users)
      .where(eq(users.email, session.user.email))
      .limit(1);

    if (user.length === 0) {
      return NextResponse.json(
        { error: "Usuário não encontrado" },
        { status: 404 }
      );
    }

    if (user[0].deletedAt || user[0].approvalStatus !== "approved" || user[0].mustChangePassword) return NextResponse.json({ error: "Conta sem acesso autorizado." }, { status: 403 });
    const userId = user[0].id;

    // Verificar se o curso existe
    const course = await db
      .select()
      .from(courses)
      .where(eq(courses.id, courseId))
      .limit(1);

    if (course.length === 0 || course[0].deletedAt) {
      return NextResponse.json(
        { error: "Curso não encontrado" },
        { status: 404 }
      );
    }

    const courseRecord = course[0];
    if (courseRecord.status != null && courseRecord.status !== "published") return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
    let offerRecord: typeof courseOffers.$inferSelect | null = null;
    if (offerId !== null) {
      if (!Number.isInteger(offerId) || offerId <= 0) {
        return NextResponse.json({ error: "offerId inválido" }, { status: 400 });
      }
      offerRecord = await db.query.courseOffers.findFirst({
        where: and(eq(courseOffers.id, offerId), eq(courseOffers.courseId, courseId)),
      }) ?? null;
      if (!offerRecord || offerRecord.deletedAt || offerRecord.status !== "published") {
        return NextResponse.json({ error: "Oferta não encontrada ou indisponível para matrícula." }, { status: 404 });
      }
      const isPrivileged = isAdminRole(user[0].role);
      if (offerRecord.sourceExternalClassId !== null && !isPrivileged) {
        return NextResponse.json({ error: "Turmas externas não aceitam autoinscrição. O aluno precisa ser cadastrado por um professor ou administrador." }, { status: 403 });
      }
    }
    // Matrícula fechada de verdade: contexto institucional
    // (enrollmentOpen=false) barra autoinscrição independente do formato
    // 1–5 e de a oferta ter origem externa. Admin continua podendo
    // matricular manualmente pelas rotas administrativas.
    if (!isAdminRole(user[0].role)) {
      const assignments = await loadContextAssignments();
      const closed = closedSelfEnrollmentContext({
        explicitContextId: offerRecord
          ? explicitContextId(assignments, ["offer", offerRecord.id], ["course", courseRecord.id])
          : explicitContextId(assignments, ["course", courseRecord.id]),
        institution: offerRecord?.institution,
        offerName: offerRecord?.offerName,
        courseTitle: courseRecord.title,
        category: courseRecord.category,
        modality: offerRecord?.modality ?? courseRecord.modality,
      });
      if (closed || courseRecord.courseType === 4) {
        return NextResponse.json({ error: CLOSED_ENROLLMENT_MESSAGE }, { status: 403 });
      }
    }
    // Critério único (lib/course-pricing): preço > 0 é pago, mesmo com isFree=true.
    const courseIsFree = isCourseFree(courseRecord);

    if (!courseIsFree) {
      const [grant, purchase] = await Promise.all([
        db.query.manualAccessGrants.findFirst({ where: and(eq(manualAccessGrants.userId, userId), eq(manualAccessGrants.courseId, courseId)) }),
        db.query.coursePurchases.findFirst({ where: and(eq(coursePurchases.userId, userId), eq(coursePurchases.courseId, courseId)) }),
      ]);
      const hasPaid = Boolean(grant || purchase?.fulfilledAt || isAdminRole(user[0].role));

      if (!hasPaid) {
        return NextResponse.json(
          { error: "Este curso é pago. É necessário concluir o pagamento via Stripe ou aguardar a liberação manual pelo administrador." },
          { status: 403 }
        );
      }
    }

    if (offerRecord) {
      const contextualEnrollment = await db.query.courseOfferStudents.findFirst({
        where: and(eq(courseOfferStudents.offerId, offerRecord.id), eq(courseOfferStudents.userId, userId)),
      });
      if (contextualEnrollment) {
        return NextResponse.json({ ...contextualEnrollment, offerId: offerRecord.id, courseId }, { status: 409 });
      }
    }

    // Verificar se o usuário já está inscrito no curso legado
    const existingEnrollment = await db
      .select()
      .from(enrollments)
      .where(
        and(
          eq(enrollments.userId, userId),
          eq(enrollments.courseId, courseId)
        )
      )
      .limit(1);

    if (existingEnrollment.length > 0 && !offerRecord) {
      return NextResponse.json(
        { error: "Você já está inscrito neste curso" },
        { status: 409 }
      );
    }

    // Matrícula dupla é transacional: legado (acesso) + oferta (fonte do
    // status) entram juntos ou não entra nenhum.
    const enrollment = await db.transaction(async (tx) => {
      if (existingEnrollment.length > 0 && offerRecord) {
        const [contextualEnrollment] = await tx.insert(courseOfferStudents).values({
          offerId: offerRecord.id,
          userId,
          name: user[0].name || user[0].email || "Aluno",
          email: user[0].email,
          status: "active",
        }).onConflictDoNothing().returning();
        return { legacy: existingEnrollment[0], contextualEnrollment, created: false };
      }
      const [legacy] = await tx
        .insert(enrollments)
        .values({ userId, courseId, status: "active", enrolledAt: new Date() })
        .returning();
      let contextualEnrollment;
      if (offerRecord) {
        [contextualEnrollment] = await tx.insert(courseOfferStudents).values({
          offerId: offerRecord.id,
          userId,
          name: user[0].name || user[0].email || "Aluno",
          email: user[0].email,
          status: "active",
        }).onConflictDoNothing().returning();
      }
      return { legacy, contextualEnrollment, created: true };
    });

    if (!enrollment.created && offerRecord) {
      return NextResponse.json({ ...enrollment.legacy, offerId: offerRecord.id, contextualEnrollment: enrollment.contextualEnrollment }, { status: 200 });
    }

    // Disparar e-mail para aluno e professor
    try {
      const studentRecord = user[0];
      const courseRecord = course[0];
      let teacherEmail = null;
      let teacherName = null;

      if (studentRecord.teacherId) {
        const teacherRec = await db.query.users.findFirst({ where: eq(users.id, studentRecord.teacherId) });
        if (teacherRec) {
          teacherEmail = teacherRec.email;
          teacherName = teacherRec.name;
        }
      }

      await notifyStudentAndTeacher({
        studentEmail: studentRecord.email,
        studentName: studentRecord.name,
        teacherEmail,
        teacherName,
        subject: `Nova Matrícula no Curso: ${courseRecord.title}`,
        messageHtml: `<p>O aluno <b>${studentRecord.name || studentRecord.email}</b> realizou matrícula no curso <b>${courseRecord.title}</b>.</p>`,
      });
    } catch (mailErr) {
      console.error("Erro ao enviar e-mail de matrícula:", mailErr);
    }

    return NextResponse.json(enrollment.legacy, { status: 201 });
  } catch (error) {
    console.error("Erro ao inscrever:", error);
    return NextResponse.json(
      { error: "Erro ao inscrever no curso" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json(
        { error: "Não autenticado" },
        { status: 401 }
      );
    }

    // Buscar usuário pelo email
    const user = await db
      .select()
      .from(users)
      .where(eq(users.email, session.user.email))
      .limit(1);

    if (user.length === 0) {
      return NextResponse.json(
        { error: "Usuário não encontrado" },
        { status: 404 }
      );
    }

    if (user[0].deletedAt || user[0].approvalStatus !== "approved" || user[0].mustChangePassword) {
      return NextResponse.json({ error: "Conta sem acesso autorizado." }, { status: 403 });
    }
    const userId = user[0].id;

    // Listar inscrições do usuário (curso projetado: sem Drive/Stripe/redirect)
    const userEnrollments = await db
      .select({
        id: enrollments.id,
        courseId: enrollments.courseId,
        progress: enrollments.progress,
        status: enrollments.status,
        enrolledAt: enrollments.enrolledAt,
        completedAt: enrollments.completedAt,
        course: {
          id: courses.id,
          title: courses.title,
          level: courses.level,
          description: courses.description,
          category: courses.category,
          instructor: courses.instructor,
          modality: courses.modality,
          isFree: courses.isFree,
          price: courses.price,
          imageUrl: courses.imageUrl,
          courseType: courses.courseType,
        },
      })
      .from(enrollments)
      .leftJoin(courses, eq(enrollments.courseId, courses.id))
      .where(eq(enrollments.userId, userId));

    const contextualEnrollments = await db
      .select({ courseId: courseOffers.courseId, offerId: courseOfferStudents.offerId })
      .from(courseOfferStudents)
      .innerJoin(courseOffers, eq(courseOfferStudents.offerId, courseOffers.id))
      .where(eq(courseOfferStudents.userId, userId));
    const offerIdsByCourse = new Map<number, number[]>();
    for (const contextual of contextualEnrollments) {
      const current = offerIdsByCourse.get(contextual.courseId) ?? [];
      current.push(contextual.offerId);
      offerIdsByCourse.set(contextual.courseId, current);
    }
    return NextResponse.json(userEnrollments.map((enrollment) => ({
      ...enrollment,
      course: projectCourseForLearner(enrollment.course),
      offerIds: offerIdsByCourse.get(enrollment.courseId) ?? [],
    })), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Erro ao buscar inscrições:", error);
    return NextResponse.json(
      { error: "Erro ao buscar inscrições" },
      { status: 500 }
    );
  }
}

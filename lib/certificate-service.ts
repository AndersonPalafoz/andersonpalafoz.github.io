import { and, eq, inArray, isNull } from "drizzle-orm";
import crypto from "node:crypto";
import {
  courseOffers,
  courseOfferStudents,
  enrollments,
  lessonProgress,
  users,
} from "@/drizzle/schema";
import { buildCertificatePdf } from "@/lib/certificate-pdf";
import { hasCourseProgressAccess } from "@/lib/course-access";
import {
  createCertificate,
  db,
  getCertificateByUserCourse,
  getCourseById,
  getLessonsByModule,
  getModulesByCourse,
} from "@/lib/db";
import { uploadCertificatePdf } from "@/lib/learning-storage";
import { exactCourseProgressPercent } from "@/lib/enrollment-progress";
import { getCertificateRevocation } from "@/lib/certificate-revocation";

export type CertificateCompletionSource =
  | "lessons"
  | "enrollment"
  | "course-offer"
  | null;

export async function getCourseCompletion(userId: number, courseId: number) {
  const modules = await getModulesByCourse(courseId);
  const lessonIds: number[] = [];
  for (const courseModule of modules) {
    const lessons = await getLessonsByModule(courseModule.id);
    lessonIds.push(...lessons.map(lesson => lesson.id));
  }
  if (lessonIds.length === 0) {
    return { percentage: 0, completedCount: 0, totalLessons: 0 };
  }

  const progressRows = await db.query.lessonProgress.findMany({
    where: and(
      eq(lessonProgress.userId, userId),
      eq(lessonProgress.completed, 1),
      inArray(lessonProgress.lessonId, lessonIds),
    ),
    columns: { lessonId: true },
  });
  const completedCount = new Set(progressRows.map(row => row.lessonId)).size;
  return {
    // Exato: 199/200 é 99 — arredondar liberava certificado faltando aula.
    percentage: exactCourseProgressPercent(completedCount, lessonIds.length),
    completedCount,
    totalLessons: lessonIds.length,
  };
}

async function getRecordedCompletionSource(
  userId: number,
  courseId: number,
): Promise<CertificateCompletionSource> {
  const enrollment = await db.query.enrollments.findFirst({
    where: and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)),
    columns: { status: true, completedAt: true },
  });
  // Matrícula cancelada/pausada não conclui nada, mesmo com completedAt antigo.
  if (
    enrollment?.status === "completed" ||
    (enrollment?.status === "active" && enrollment?.completedAt)
  ) {
    return "enrollment";
  }

  const offers = await db.query.courseOffers.findMany({
    where: and(eq(courseOffers.courseId, courseId), isNull(courseOffers.deletedAt)),
    columns: { id: true },
  });
  if (!offers.length) return null;

  const offerStudent = await db.query.courseOfferStudents.findFirst({
    where: and(
      inArray(courseOfferStudents.offerId, offers.map(offer => offer.id)),
      eq(courseOfferStudents.userId, userId),
    ),
    columns: { status: true, completedAt: true },
  });
  return offerStudent?.status === "completed" ||
    (offerStudent?.status === "active" && offerStudent?.completedAt)
    ? "course-offer"
    : null;
}

/**
 * Emissão automática e idempotente do certificado único.
 *
 * A conclusão pode vir de 100% das aulas do curso interno ou do estado de
 * conclusão já registrado na matrícula/oferta. Cursos externos/corporativos
 * (tipo 4) não recebem certificado do site automaticamente, porque a regra
 * institucional deles não deve ser misturada com a dos cursos próprios.
 */
export async function issueCertificateIfEligible(userId: number, courseId: number) {
  const course = await getCourseById(courseId);
  if (!course) throw new Error("Curso não encontrado.");

  const [completion, student, existing] = await Promise.all([
    getCourseCompletion(userId, courseId),
    db.query.users.findFirst({ where: eq(users.id, userId) }),
    getCertificateByUserCourse(userId, courseId),
  ]);

  if (existing) {
    // Certificado revogado não é elegível nem "já emitido válido": a
    // revogação manda, e a conferência é fail-closed (erro propaga).
    const revocation = await getCertificateRevocation(existing.id);
    if (revocation) {
      return {
        eligible: false,
        percentage: completion.percentage,
        completionSource: null as CertificateCompletionSource,
        certificate: null,
        course,
        student,
      };
    }
    return {
      eligible: true,
      percentage: 100,
      completionSource: null as CertificateCompletionSource,
      certificate: existing,
      course,
      student,
    };
  }

  if (!(await hasCourseProgressAccess(student ?? null, course))) {
    return {
      eligible: false,
      percentage: completion.percentage,
      completionSource: null as CertificateCompletionSource,
      certificate: null,
      course,
      student,
    };
  }

  if (course.courseType === 4) {
    return {
      eligible: false,
      percentage: completion.percentage,
      completionSource: null as CertificateCompletionSource,
      certificate: null,
      course,
      student,
    };
  }

  const completionSource: CertificateCompletionSource =
    completion.totalLessons > 0 && completion.completedCount >= completion.totalLessons
      ? "lessons"
      : await getRecordedCompletionSource(userId, courseId);

  if (!completionSource) {
    return {
      eligible: false,
      percentage: completion.percentage,
      completionSource,
      certificate: null,
      course,
      student,
    };
  }

  const studentName = student?.name?.trim();
  const courseTitle = course.title?.trim();
  const level = course.level?.trim();
  if (!studentName || !courseTitle || !level) {
    return {
      eligible: false,
      percentage: 100,
      completionSource,
      certificate: null,
      course,
      student,
    };
  }

  // Código com 128 bits aleatórios e sem IDs embutidos: o código é a
  // credencial da verificação pública, então não pode ser enumerável
  // (antes eram 32 bits + curso/usuário no próprio código).
  const certificateCode = `AP-CERT-${crypto.randomBytes(16).toString("hex").toUpperCase()}`;
  const bytes = await buildCertificatePdf({
    studentName,
    courseTitle,
    level,
    issuedAt: new Date(),
    certificateCode,
  });
  const uploaded = await uploadCertificatePdf(userId, courseId, bytes);
  const certificate = await createCertificate({
    userId,
    courseId,
    level,
    certificateCode,
    certificateUrl: uploaded.url,
  });

  return {
    eligible: true,
    percentage: 100,
    completionSource,
    certificate,
    course,
    student,
  };
}

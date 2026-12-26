import { isAdminRole } from "@/lib/role-capabilities";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/drizzle/schema";
import * as relations from "@/drizzle/relations";
import { and, asc, desc, eq, inArray, isNull, isNotNull, ne, or, sql } from "drizzle-orm";
import { parseGoogleDriveLinks } from "@/lib/google-drive-links";
import {
  normalizeCourseType,
  validateCourseTypeFields,
  type SyncModality,
} from "@/lib/course-types";
import { validateCoursePurposeFields, type CoursePurpose, type EspArea } from "@/lib/course-purposes";
import { validateMaterialLayerFields, type CoursePlan } from "@/lib/course-layers";
import { enrollmentProgressPercent, exactCourseProgressPercent } from "@/lib/enrollment-progress";

// O template pode fornecer DATABASE_URL apontando para TiDB/MySQL. Esta aplicação
// usa Drizzle + postgres-js, portanto o DSN Neon precisa ter precedência.
const connectionString =
  process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "NEON_DATABASE_URL (or DATABASE_URL) environment variable is not set"
  );
}

if (
  !connectionString.startsWith("postgres://") &&
  !connectionString.startsWith("postgresql://")
) {
  throw new Error(
    "The database connection must use a PostgreSQL URL (postgres:// or postgresql://)"
  );
}

// Create the connection
// prepare: false e necessario porque a connection string do Neon usada
// em producao e do endpoint "-pooler" (PgBouncer em modo transaction
// pooling). Nesse modo, prepared statements (que o driver `postgres`
// usa por padrao) nao sao confiaveis -- cada query pode ser roteada
// para uma conexao fisica diferente do pool, onde o statement nunca
// foi de fato preparado. Isso causava falhas intermitentes (algumas
// queries funcionavam, outras nao, sem padrao aparente).
const client = postgres(connectionString, { prepare: false });

// Create the database instance
export const db = drizzle(client, { schema: { ...schema, ...relations } });

export type Database = typeof db;

// Query Helpers
export async function getCourses(instructorName?: string | null) {
  return await db.query.courses.findMany({
    where: instructorName
      ? and(isNull(schema.courses.deletedAt), eq(schema.courses.instructor, instructorName))
      : isNull(schema.courses.deletedAt),
  });
}

export async function getTrashCourses(instructorName?: string | null) {
  if (instructorName) {
    return await db.query.courses.findMany({
      where: and(
        isNotNull(schema.courses.deletedAt),
        eq(schema.courses.instructor, instructorName)
      ),
      orderBy: desc(schema.courses.deletedAt),
    });
  }
  return await db.query.courses.findMany({
    where: isNotNull(schema.courses.deletedAt),
    orderBy: desc(schema.courses.deletedAt),
  });
}

export async function getCourseById(id: number) {
  return await db.query.courses.findFirst({
    where: and(eq(schema.courses.id, id), isNull(schema.courses.deletedAt)),
  });
}

export async function restoreCourse(id: number) {
  const [updated] = await db
    .update(schema.courses)
    .set({ deletedAt: null, updatedAt: new Date() })
    .where(eq(schema.courses.id, id))
    .returning();
  return updated;
}

export async function softDeleteCourse(id: number) {
  const [updated] = await db
    .update(schema.courses)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(schema.courses.id, id))
    .returning();
  return updated;
}

export async function getMaterials(instructorId?: number) {
  const conditions = [isNull(schema.materials.deletedAt)];
  if (instructorId)
    conditions.push(eq(schema.materials.instructorId, instructorId));
  return await db
    .select()
    .from(schema.materials)
    .where(and(...conditions))
    .orderBy(desc(schema.materials.createdAt));
}

export async function getMaterialById(id: number) {
  return await db.query.materials.findFirst({
    where: eq(schema.materials.id, id),
  });
}

export async function getRelatedMaterials(
  materialId: number,
  category: string,
  level: string,
  limit = 3
) {
  // Otimização para plano gratuito do Neon: limitar busca diretamente no SGBD por categoria/nível e excluir o id atual
  const rows = await db.query.materials.findMany({
    where: and(eq(schema.materials.isPublic, true), isNull(schema.materials.deletedAt)),
    orderBy: desc(schema.materials.createdAt),
    limit: 15,
  });
  return rows
    .filter(
      m => m.id !== materialId && (m.category === category || m.level === level)
    )
    .slice(0, limit);
}

export async function getSavedMaterialIds(
  userId: number,
  materialIds: number[]
) {
  if (materialIds.length === 0) return [];
  const rows = await db
    .select({ materialId: schema.savedMaterials.materialId })
    .from(schema.savedMaterials)
    .where(
      and(
        eq(schema.savedMaterials.userId, userId),
        inArray(schema.savedMaterials.materialId, materialIds)
      )
    );
  return rows.map(row => row.materialId);
}

export async function getArticles() {
  return await db.query.articles.findMany({
    orderBy: desc(schema.articles.published),
  });
}

export async function getArticleBySlug(slug: string) {
  return await db.query.articles.findFirst({
    where: eq(schema.articles.slug, slug),
  });
}

export async function getUserByEmail(email: string) {
  return await db.query.users.findFirst({
    where: eq(schema.users.email, email),
  });
}

export async function updateUserProfile(
  userId: number,
  data: Partial<{
    name: string;
    socialName: string | null;
    cpf: string | null;
    phone: string | null;
    location: string | null;
    bio: string | null;
    avatarUrl: string | null;
  }>
) {
  // Retorna SOMENTE campos seguros de perfil. Nunca devolva a linha inteira:
  // ela inclui passwordHash e outros campos sensíveis (stripeCustomerId, openId etc.).
  return await db
    .update(schema.users)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(schema.users.id, userId))
    .returning({
      id: schema.users.id,
      name: schema.users.name,
      socialName: schema.users.socialName,
      cpf: schema.users.cpf,
      email: schema.users.email,
      phone: schema.users.phone,
      location: schema.users.location,
      bio: schema.users.bio,
      avatarUrl: schema.users.avatarUrl,
    });
}

/**
 * Cursos do aluno para "Meus cursos"/dashboard.
 *
 * Regras (correção 24/12/2026):
 * - matrícula cancelada/pausada e curso na lixeira (deletedAt) NÃO aparecem
 *   (antes apareciam como se o aluno ainda tivesse acesso);
 * - vínculo só por OFERTA (courseOfferStudents não cancelado, oferta não
 *   excluída), só por CORTESIA (manualAccessGrants) ou só por COMPRA
 *   cumprida também aparece, mesmo sem matrícula legada — antes esses
 *   alunos tinham acesso ao conteúdo mas o curso sumia de "Meus cursos";
 * - `includeInactive` é só para o histórico acadêmico, que precisa mostrar
 *   também o que foi cancelado/pausado (curso excluído continua fora).
 *
 * Entradas sintetizadas (oferta/cortesia/compra sem matrícula legada) têm
 * id negativo estável e `accessSource` indicando a origem do vínculo.
 */
export async function getUserEnrollments(
  userId: number,
  options?: { includeInactive?: boolean },
) {
  const includeInactive = options?.includeInactive === true;
  const legacyRows = await db.query.enrollments.findMany({
    where: eq(schema.enrollments.userId, userId),
    with: {
      course: true,
    },
  });

  type Entry = (typeof legacyRows)[number] & {
    offerIds: number[];
    accessSource: "enrollment" | "course-offer" | "manual-grant" | "purchase";
  };
  const entriesByCourse = new Map<number, Entry>();
  const offerIdsByCourse = new Map<number, number[]>();

  const isVisibleLegacy = (row: (typeof legacyRows)[number]) =>
    Boolean(row.course) &&
    !row.course.deletedAt &&
    (includeInactive || row.status === "active" || row.status === "completed");

  for (const row of legacyRows) {
    if (!isVisibleLegacy(row)) continue;
    entriesByCourse.set(row.courseId, { ...row, offerIds: [], accessSource: "enrollment" });
  }

  // Vínculos alternativos. A camada de ofertas é opcional durante a
  // migração progressiva: se a tabela ainda não existir neste ambiente,
  // o dashboard legado continua funcionando (mesmo cuidado de antes).
  type OfferRow = {
    offerStudentId: number;
    offerId: number;
    courseId: number;
    status: string;
    enrolledAt: Date;
    completedAt: Date | null;
  };
  let offerRows: OfferRow[] = [];
  try {
    offerRows = await db
      .select({
        offerStudentId: schema.courseOfferStudents.id,
        offerId: schema.courseOfferStudents.offerId,
        courseId: schema.courseOffers.courseId,
        status: schema.courseOfferStudents.status,
        enrolledAt: schema.courseOfferStudents.enrolledAt,
        completedAt: schema.courseOfferStudents.completedAt,
      })
      .from(schema.courseOfferStudents)
      .innerJoin(schema.courseOffers, eq(schema.courseOfferStudents.offerId, schema.courseOffers.id))
      .where(
        and(
          eq(schema.courseOfferStudents.userId, userId),
          isNull(schema.courseOffers.deletedAt),
        ),
      );
  } catch (error) {
    console.warn(
      "[DB] Vínculos de oferta indisponíveis; usando matrículas legadas.",
      error instanceof Error ? error.message : "erro desconhecido",
    );
  }

  const activeOfferRows = offerRows.filter(
    (row) => includeInactive || row.status !== "cancelled",
  );
  for (const row of activeOfferRows) {
    const current = offerIdsByCourse.get(row.courseId) ?? [];
    if (!current.includes(row.offerId)) current.push(row.offerId);
    offerIdsByCourse.set(row.courseId, current);
  }

  const [grantRows, purchaseRows] = await Promise.all([
    db.query.manualAccessGrants
      .findMany({ where: eq(schema.manualAccessGrants.userId, userId) })
      .catch(() => []),
    db.query.coursePurchases
      .findMany({ where: eq(schema.coursePurchases.userId, userId) })
      .catch(() => []),
  ]);
  const courseGrants = grantRows.flatMap((grant) =>
    grant.courseId === null ? [] : [{ ...grant, courseId: grant.courseId }],
  );
  const fulfilledPurchases = purchaseRows.filter((purchase) => purchase.fulfilledAt);

  // Cursos que só têm vínculo alternativo precisam da linha do curso.
  const alternativeCourseIds = [
    ...new Set([
      ...activeOfferRows.map((row) => row.courseId),
      ...courseGrants.map((grant) => grant.courseId),
      ...fulfilledPurchases.map((purchase) => purchase.courseId),
    ]),
  ].filter((courseId) => !entriesByCourse.has(courseId));
  const alternativeCourses = alternativeCourseIds.length
    ? await db.query.courses.findMany({
        where: and(
          inArray(schema.courses.id, alternativeCourseIds),
          isNull(schema.courses.deletedAt),
        ),
      })
    : [];
  const courseById = new Map(alternativeCourses.map((course) => [course.id, course]));

  const synthesize = (
    courseId: number,
    fields: {
      id: number;
      status: Entry["status"];
      enrolledAt: Date;
      completedAt: Date | null;
      accessSource: Entry["accessSource"];
    },
  ) => {
    const course = courseById.get(courseId) ?? entriesByCourse.get(courseId)?.course;
    if (!course) return;
    const existing = entriesByCourse.get(courseId);
    // Vínculo alternativo ativo vence matrícula legada cancelada/pausada
    // (histórico inclusive): o aluno TEM acesso, não mostrar como cancelado.
    if (existing && existing.status !== "cancelled" && existing.status !== "paused") return;
    if (existing && fields.status === "cancelled") return;
    entriesByCourse.set(courseId, {
      id: fields.id,
      userId,
      courseId,
      progress: 0,
      currentModule: 0,
      status: fields.status,
      enrolledAt: fields.enrolledAt,
      completedAt: fields.completedAt,
      course,
      offerIds: offerIdsByCourse.get(courseId) ?? [],
      accessSource: fields.accessSource,
    });
  };

  for (const row of activeOfferRows) {
    if (row.status === "cancelled" && !includeInactive) continue;
    synthesize(row.courseId, {
      id: -(1_000_000 + row.offerStudentId),
      status: row.status === "completed" ? "completed" : row.status === "cancelled" ? "cancelled" : "active",
      enrolledAt: row.enrolledAt,
      completedAt: row.completedAt,
      accessSource: "course-offer",
    });
  }
  for (const grant of courseGrants) {
    synthesize(grant.courseId, {
      id: -(2_000_000 + grant.id),
      status: "active",
      enrolledAt: grant.createdAt,
      completedAt: null,
      accessSource: "manual-grant",
    });
  }
  for (const purchase of fulfilledPurchases) {
    synthesize(purchase.courseId, {
      id: -(3_000_000 + purchase.id),
      status: "active",
      enrolledAt: purchase.fulfilledAt ?? purchase.createdAt,
      completedAt: null,
      accessSource: "purchase",
    });
  }

  const entries = [...entriesByCourse.values()].map((entry) => ({
    ...entry,
    offerIds: offerIdsByCourse.get(entry.courseId) ?? entry.offerIds,
  }));

  // Progresso derivado das aulas concluídas (mesma conta do
  // getResumeLesson): a coluna enrollments.progress nem sempre é
  // atualizada, e dashboard/histórico/perfil/exportação divergiam
  // (9% no topo, 0% na tabela). Uma conta só, na origem.
  const courseIds = [...new Set(entries.map((entry) => entry.courseId))];
  const totalLessonsByCourse = new Map<number, number>();
  const completedLessonsByCourse = new Map<number, number>();
  if (courseIds.length > 0) {
    try {
      const courseModules = await db.query.modules.findMany({
        where: inArray(schema.modules.courseId, courseIds),
      });
      const courseIdByModule = new Map(courseModules.map((courseModule) => [courseModule.id, courseModule.courseId]));
      const lessonRows = courseModules.length > 0
        ? await db.query.lessons.findMany({
            where: inArray(schema.lessons.moduleId, courseModules.map((courseModule) => courseModule.id)),
          })
        : [];
      const courseIdByLesson = new Map<number, number>();
      for (const lesson of lessonRows) {
        const courseId = lesson.moduleId ? courseIdByModule.get(lesson.moduleId) : undefined;
        if (!courseId) continue;
        courseIdByLesson.set(lesson.id, courseId);
        totalLessonsByCourse.set(courseId, (totalLessonsByCourse.get(courseId) ?? 0) + 1);
      }
      if (lessonRows.length > 0) {
        const completedRows = await db.query.lessonProgress.findMany({
          where: and(
            eq(schema.lessonProgress.userId, userId),
            inArray(schema.lessonProgress.lessonId, lessonRows.map((lesson) => lesson.id)),
          ),
        });
        const counted = new Set<string>();
        for (const row of completedRows) {
          if (row.completed !== 1) continue;
          const courseId = courseIdByLesson.get(row.lessonId);
          if (!courseId) continue;
          const key = `${courseId}:${row.lessonId}`;
          if (counted.has(key)) continue;
          counted.add(key);
          completedLessonsByCourse.set(courseId, (completedLessonsByCourse.get(courseId) ?? 0) + 1);
        }
      }
    } catch (error) {
      console.warn(
        "[DB] Progresso derivado indisponível; usando a coluna gravada.",
        error instanceof Error ? error.message : "erro desconhecido",
      );
    }
  }
  return entries.map((entry) => ({
    ...entry,
    progress: enrollmentProgressPercent({
      storedProgress: entry.progress,
      completedLessons: completedLessonsByCourse.get(entry.courseId) ?? 0,
      totalLessons: totalLessonsByCourse.get(entry.courseId) ?? 0,
      status: entry.status,
    }),
  }));
}


export async function enrollUser(userId: number, courseId: number) {
  return await db.insert(schema.enrollments).values({
    userId,
    courseId,
    progress: 0,
    currentModule: 0,
    status: "active",
  });
}

export async function getActivities(courseId: number) {
  return await db.query.activities.findMany({
    where: eq(schema.activities.courseId, courseId),
  });
}

export async function getUserActivityProgress(userId: number) {
  return await db.query.userActivityProgress.findMany({
    where: eq(schema.userActivityProgress.userId, userId),
    with: {
      activity: true,
    },
  });
}

export async function getCertificates(userId: number) {
  return await db.query.certificates.findMany({
    where: eq(schema.certificates.userId, userId),
    with: {
      course: true,
    },
  });
}

export async function getCertificateByUserCourse(
  userId: number,
  courseId: number
) {
  return await db.query.certificates.findFirst({
    where: and(
      eq(schema.certificates.userId, userId),
      eq(schema.certificates.courseId, courseId)
    ),
    with: { course: true },
  });
}

export async function getAllCertificatesForAdmin() {
  return await db.query.certificates.findMany({
    with: { user: true, course: true },
    orderBy: desc(schema.certificates.issuedAt),
  });
}

export async function createCertificate(data: {
  userId: number;
  courseId: number;
  level: string;
  certificateCode: string;
  certificateUrl?: string;
}) {
  const existing = await getCertificateByUserCourse(data.userId, data.courseId);
  if (existing) return existing;
  const inserted = await db
    .insert(schema.certificates)
    .values(data)
    .returning();
  return inserted[0];
}

export async function getSpeakingAttempts(userId: number, activityId: number) {
  return await db.query.speakingAttempts.findMany({
    where: and(
      eq(schema.speakingAttempts.userId, userId),
      eq(schema.speakingAttempts.activityId, activityId)
    ),
    orderBy: desc(schema.speakingAttempts.attemptNumber),
  });
}

export async function createSpeakingAttempt(
  data: schema.InsertSpeakingAttempt
) {
  const attempts = await getSpeakingAttempts(data.userId, data.activityId);
  const attemptNumber =
    data.attemptNumber ??
    (attempts.length > 0
      ? Math.max(...attempts.map(item => item.attemptNumber)) + 1
      : 1);
  const inserted = await db
    .insert(schema.speakingAttempts)
    .values({ ...data, attemptNumber })
    .returning();
  return inserted[0];
}

// Modules and Lessons helpers
export async function getModulesByCourse(courseId: number) {
  const rows = await db.query.modules.findMany({
    where: eq(schema.modules.courseId, courseId),
    orderBy: schema.modules.order,
  });
  const { getArchivedIds } = await import("@/lib/lifecycle-archive");
  const archived = await getArchivedIds("module");
  return rows.filter((row) => !archived.has(row.id));
}

export async function getModuleById(id: number) {
  return await db.query.modules.findFirst({
    where: eq(schema.modules.id, id),
  });
}

export async function getLessonsByModule(moduleId: number) {
  const rows = await db.query.lessons.findMany({
    where: eq(schema.lessons.moduleId, moduleId),
    orderBy: schema.lessons.order,
  });
  const { getArchivedIds } = await import("@/lib/lifecycle-archive");
  const archived = await getArchivedIds("lesson");
  return rows.filter((row) => !archived.has(row.id));
}

export async function getLessonById(id: number) {
  return await db.query.lessons.findFirst({
    where: eq(schema.lessons.id, id),
  });
}

export async function getUserLessonProgress(userId: number, lessonId: number) {
  return await db.query.lessonProgress.findFirst({
    where: table => and(eq(table.userId, userId), eq(table.lessonId, lessonId)),
  });
}

export async function updateLessonProgress(
  userId: number,
  lessonId: number,
  completed: number
) {
  return await db
    .insert(schema.lessonProgress)
    .values({
      userId,
      lessonId,
      completed,
      completedAt: completed ? new Date() : null,
    })
    .onConflictDoUpdate({
      target: [schema.lessonProgress.userId, schema.lessonProgress.lessonId],
      set: {
        completed,
        completedAt: completed ? new Date() : null,
        updatedAt: new Date(),
      },
    });
}

// Progress helpers
export async function getUserProgress(userId: number, courseId: number) {
  return await db.query.progress.findFirst({
    where: table => and(eq(table.userId, userId), eq(table.courseId, courseId)),
  });
}

export async function updateCourseProgress(
  userId: number,
  courseId: number,
  lessonsCompletedInput: number,
  totalLessonsInput: number
) {
  // Contagens saneadas e percentual exato: 199/200 nunca grava 100/completed.
  const totalLessons = Math.max(0, Math.floor(Number(totalLessonsInput) || 0));
  const lessonsCompleted = Math.min(
    totalLessons,
    Math.max(0, Math.floor(Number(lessonsCompletedInput) || 0)),
  );
  const percentageCompleted = exactCourseProgressPercent(lessonsCompleted, totalLessons);
  const status =
    percentageCompleted === 100
      ? "completed"
      : percentageCompleted > 0
        ? "in_progress"
        : "pending";

  return await db
    .insert(schema.progress)
    .values({
      userId,
      courseId,
      lessonsCompleted,
      totalLessons,
      percentageCompleted,
      status: status as any,
    })
    .onConflictDoUpdate({
      target: [schema.progress.userId, schema.progress.courseId],
      set: {
        lessonsCompleted,
        totalLessons,
        percentageCompleted,
        status: status as any,
        updatedAt: new Date(),
      },
    });
}

// Admin CRUD helpers for Courses
export type CourseWriteData = {
  title: string;
  description?: string;
  level: string;
  category?: string;
  modules?: number;
  instructor?: string;
  modality?: string;
  isFree?: boolean;
  price?: number;
  imageUrl?: string;
  audioUrl?: string;
  videoUrl?: string;
  googleDriveLinks?: string | string[] | null;
  classDays?: string;
  classTime?: string;
  workloadHours?: number;
  durationType?: "annual" | "semester" | "workload" | "custom";
  durationValue?: number | null;
  durationUnit?: string | null;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  maxAbsencePercent?: number;
  hasUnits?: boolean;
  unitCount?: number | null;
  gradingScope?: "course" | "unit";
  passingAverage?: number;
  unitPassingAverages?: string | null;
  courseType?: number;
  externalRedirectUrl?: string | null;
  syncModality?: SyncModality;
  /** Finalidade pedagógica (migração 0094); nulo = não classificado. */
  purpose?: CoursePurpose | null;
  espArea?: EspArea | null;
  targetOutcome?: string | null;
  syllabus?: CoursePlan | null;
  status?: "draft" | "published" | "archived";
  founderPrice?: number | null;
  billingPeriod?: "month" | "one_time" | null;
  minStudents?: number | null;
  maxStudents?: number | null;
};

function validateCourseWriteData(
  data: Pick<
    CourseWriteData,
    "courseType" | "externalRedirectUrl" | "syncModality" | "purpose" | "espArea"
  >,
  partial = false
) {
  const error = validateCourseTypeFields({
    courseType: data.courseType ?? 1,
    externalRedirectUrl: data.externalRedirectUrl,
    syncModality: data.syncModality,
  });
  if (error) throw new Error(error);
  // Finalidade × área: na edição parcial, só valida quando um dos dois
  // campos veio (a rota admin completa com o valor atual do curso).
  if (!partial || data.purpose !== undefined || data.espArea !== undefined) {
    const purposeError = validateCoursePurposeFields(data);
    if (purposeError) throw new Error(purposeError);
  }
}

/**
 * Executor de inserção: o `db` global ou a transação (`tx`) de quem chama.
 * A rota de criação do professor passa a transação para gravar curso +
 * oferta-dono atomicamente — sem oferta, o curso nasce órfão e some da
 * listagem do próprio criador ao recarregar (vínculo é via oferta).
 */
export type CourseInsertExecutor = Pick<Database, "insert">;

export async function createCourse(data: CourseWriteData, executor: CourseInsertExecutor = db) {
  validateCourseWriteData(data);
  return await executor
    .insert(schema.courses)
    .values({
      title: data.title,
      description: data.description,
      level: data.level,
      category: data.category,
      modules: data.modules || 0,
      instructor: data.instructor || "Anderson Palafoz",
      modality: data.modality || "individual",
      isFree: data.isFree ?? true,
      price: data.price !== undefined ? data.price.toFixed(2) : "0.00",
      imageUrl: data.imageUrl,
      audioUrl: data.audioUrl,
      videoUrl: data.videoUrl,
      googleDriveLinks:
        parseGoogleDriveLinks(data.googleDriveLinks).join("\n") || null,
      classDays: data.classDays,
      classTime: data.classTime,
      workloadHours: data.workloadHours,
      durationType: data.durationType || "semester",
      durationValue: data.durationValue ?? null,
      durationUnit: data.durationUnit?.trim() || null,
      startDate: data.startDate ? new Date(data.startDate) : null,
      endDate: data.endDate ? new Date(data.endDate) : null,
      maxAbsencePercent: data.maxAbsencePercent,
      hasUnits: data.hasUnits ?? false,
      unitCount: data.hasUnits ? (data.unitCount ?? 1) : 1,
      gradingScope: data.hasUnits && data.gradingScope === "unit" ? "unit" : "course",
      passingAverage: String(data.passingAverage ?? 6),
      unitPassingAverages: data.hasUnits && data.gradingScope === "unit" ? data.unitPassingAverages ?? null : null,
      courseType: normalizeCourseType(data.courseType),
      externalRedirectUrl: data.externalRedirectUrl?.trim() || null,
      syncModality: data.syncModality || "none",
      purpose: data.purpose ?? null,
      espArea: data.purpose === "fins_especificos" ? data.espArea ?? null : null,
      targetOutcome: data.targetOutcome?.trim() || null,
      syllabus: data.syllabus ?? null,
      status: data.status ?? "draft",
      founderPrice: data.founderPrice != null ? data.founderPrice.toFixed(2) : null,
      billingPeriod: data.billingPeriod ?? null,
      minStudents: data.minStudents ?? null,
      maxStudents: data.maxStudents ?? null,
    })
    .returning();
}

export async function updateCourse(id: number, data: Partial<CourseWriteData>) {
  validateCourseWriteData(data, true);
  const {
    price,
    founderPrice,
    googleDriveLinks,
    startDate,
    endDate,
    courseType,
    externalRedirectUrl,
    syncModality,
    hasUnits,
    unitCount,
    gradingScope,
    passingAverage,
    unitPassingAverages,
    ...courseData
  } = data;
  // Preço alterado invalida o Price do Stripe: sem isso o checkout cobra o
  // valor antigo enquanto o site exibe o novo. O próximo checkout cria um
  // Price novo a partir do preço atual (ensureCoursePrice).
  let invalidateStripePrice = false;
  if (price !== undefined) {
    const current = await db.query.courses.findFirst({ where: eq(schema.courses.id, id) });
    invalidateStripePrice = Boolean(current?.stripePriceId) && Math.round(Number(current?.price || 0) * 100) !== Math.round(price * 100);
  }
  return await db
    .update(schema.courses)
    .set({
      ...courseData,
      ...(price !== undefined ? { price: price.toFixed(2) } : {}),
      ...(founderPrice !== undefined ? { founderPrice: founderPrice != null ? founderPrice.toFixed(2) : null } : {}),
      ...(invalidateStripePrice ? { stripePriceId: null } : {}),
      ...(googleDriveLinks !== undefined
        ? {
            googleDriveLinks:
              parseGoogleDriveLinks(googleDriveLinks).join("\n") || null,
          }
        : {}),
      ...(startDate !== undefined
        ? { startDate: startDate ? new Date(startDate) : null }
        : {}),
      ...(endDate !== undefined
        ? { endDate: endDate ? new Date(endDate) : null }
        : {}),
      ...(courseType !== undefined
        ? { courseType: normalizeCourseType(courseType) }
        : {}),
      ...(externalRedirectUrl !== undefined
        ? { externalRedirectUrl: externalRedirectUrl?.trim() || null }
        : {}),
      ...(syncModality !== undefined
        ? { syncModality: syncModality || "none" }
        : {}),
      ...(hasUnits !== undefined ? { hasUnits, unitCount: hasUnits ? (unitCount ?? 1) : 1 } : {}),
      ...(gradingScope !== undefined ? { gradingScope: hasUnits === false ? "course" : gradingScope } : {}),
      ...(passingAverage !== undefined ? { passingAverage: String(passingAverage) } : {}),
      ...(unitPassingAverages !== undefined ? { unitPassingAverages: gradingScope === "unit" ? unitPassingAverages : null } : {}),
      updatedAt: new Date(),
    })
    .where(eq(schema.courses.id, id))
    .returning();
}

export async function deleteCourse(id: number) {
  return await db
    .delete(schema.courses)
    .where(eq(schema.courses.id, id))
    .returning();
}

// Admin CRUD helpers for Materials
/**
 * Valida e normaliza o preço avulso de um material vindo do painel admin.
 * Aceita número ou string numérica em reais ("19.90", 19.9, "0"). Retorna
 * `undefined` quando o campo não foi enviado (manter o valor atual),
 * `null` quando enviado vazio (remover o preço avulso — o material deixa
 * de ser vendido avulso e continua incluído no curso) e a string com 2
 * casas decimais quando válido. Preço negativo ou com mais de 2 casas é
 * recusado. O preço é decisão comercial do Anderson: as rotas admin só
 * aceitam o campo de administradores globais (ver `isGlobalAdmin` nas
 * rotas de materiais); aqui só há validação, não autorização.
 */
export function parseMaterialPrice(value: unknown):
  | { ok: true; price: string | null | undefined }
  | { ok: false; error: string } {
  if (value === undefined) return { ok: true, price: undefined };
  if (value === null || value === "") return { ok: true, price: null };
  // Validar pelo texto (sem aritmética de ponto flutuante): inteiro ou com
  // 1–2 casas decimais, sem sinal, sem notação científica.
  const text = typeof value === "number" ? String(value) : String(value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    return { ok: false, error: "Preço do material inválido: informe um valor em reais maior ou igual a zero, com no máximo 2 casas decimais." };
  }
  const numeric = Number(text);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return { ok: false, error: "Preço do material inválido: informe um valor em reais maior ou igual a zero." };
  }
  return { ok: true, price: numeric.toFixed(2) };
}

export type MaterialWriteData = {
  title: string;
  description?: string;
  category: string;
  level: string;
  fileUrl?: string;
  isPublic?: boolean;
  instructorId?: number;
  /** Preço avulso em reais ("19.90"); omitido = "0" (sem venda avulsa). */
  price?: string | null;
  /** Camadas da trilha (migração 0094). courseId só entra via sessão validada na rota. */
  courseId?: number | null;
  sessionId?: number | null;
  phase?: string | null;
  audience?: string | null;
  kind?: string | null;
  printInClass?: boolean;
  downloadable?: boolean;
  altText?: string | null;
};

export async function createMaterial(data: MaterialWriteData) {
  const layerError = validateMaterialLayerFields(data);
  if (layerError) throw new Error(layerError);
  return await db
    .insert(schema.materials)
    .values({
      title: data.title,
      description: data.description,
      category: data.category,
      level: data.level,
      fileUrl: data.fileUrl,
      // Material do professor nunca nasce público, mesmo se o formulário errar.
      isPublic: data.audience === "professor" ? false : data.isPublic ?? true,
      instructorId: data.instructorId,
      price: data.price ?? "0",
      courseId: data.courseId ?? null,
      sessionId: data.sessionId ?? null,
      phase: data.phase ?? null,
      audience: data.audience ?? null,
      kind: data.kind ?? null,
      printInClass: data.printInClass ?? false,
      downloadable: data.downloadable ?? true,
      altText: data.altText?.trim() || null,
    })
    .returning();
}

export async function updateMaterial(
  id: number,
  data: Partial<MaterialWriteData>
) {
  const layerError = validateMaterialLayerFields(data);
  if (layerError) throw new Error(layerError);
  // Allowlist: nunca aceitar stripePriceId/downloads/deletedAt vindos do
  // corpo da requisição (mass assignment). courseId só é gravado quando a
  // rota o derivou de uma sessão validada, nunca direto do cliente.
  const allowed: Record<string, unknown> = {};
  for (const key of [
    "title", "description", "category", "level", "fileUrl", "isPublic", "price",
    "courseId", "sessionId", "phase", "audience", "kind",
    "printInClass", "downloadable", "altText",
  ] as const) {
    if (key in data) allowed[key] = data[key];
  }
  if (allowed.audience === "professor") allowed.isPublic = false;
  // Preço avulso alterado (ou removido) invalida o Price do Stripe, pelo
  // mesmo motivo dos cursos: checkout não pode cobrar o valor antigo.
  if ("price" in allowed) {
    const current = await db.query.materials.findFirst({ where: eq(schema.materials.id, id) });
    const currentCents = current?.price == null ? null : Math.round(Number(current.price) * 100);
    const nextCents = allowed.price == null ? null : Math.round(Number(allowed.price) * 100);
    if (current?.stripePriceId && currentCents !== nextCents) allowed.stripePriceId = null;
  }
  return await db
    .update(schema.materials)
    .set({
      ...allowed,
      updatedAt: new Date(),
    })
    .where(eq(schema.materials.id, id))
    .returning();
}

export async function deleteMaterial(id: number) {
  await db
    .delete(schema.materialProgress)
    .where(eq(schema.materialProgress.materialId, id));
  await db
    .delete(schema.savedMaterials)
    .where(eq(schema.savedMaterials.materialId, id));
  return await db
    .delete(schema.materials)
    .where(eq(schema.materials.id, id))
    .returning();
}

export async function incrementMaterialDownloads(id: number) {
  const material = await getMaterialById(id);
  if (!material) return null;

  return await db
    .update(schema.materials)
    .set({
      downloads: material.downloads + 1,
    })
    .where(eq(schema.materials.id, id))
    .returning();
}

// Admin CRUD helpers for Articles
export async function createArticle(data: {
  title: string;
  slug: string;
  content?: string;
  category?: string;
  readingTime?: number;
  published?: Date;
}) {
  return await db
    .insert(schema.articles)
    .values({
      title: data.title,
      slug: data.slug,
      content: data.content,
      category: data.category,
      readingTime: data.readingTime,
      published: data.published,
    })
    .returning();
}

export async function updateArticle(
  id: number,
  data: Partial<{
    title: string;
    slug: string;
    content: string;
    category: string;
    readingTime: number;
    published: Date;
  }>
) {
  return await db
    .update(schema.articles)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(schema.articles.id, id))
    .returning();
}

export async function deleteArticle(id: number) {
  return await db
    .delete(schema.articles)
    .where(eq(schema.articles.id, id))
    .returning();
}

export async function publishArticle(id: number) {
  return await db
    .update(schema.articles)
    .set({
      published: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(schema.articles.id, id))
    .returning();
}

// Admin dashboard statistics
export async function getAdminStats() {
  // Só as colunas usadas nos indicadores, em paralelo: carregar as tabelas
  // inteiras em sequência deixava o painel lento e sujeito a timeout.
  const [coursesCount, materialsCount, articlesCount, usersCount, enrollmentsCount] =
    await Promise.all([
      db.query.courses.findMany({ columns: { deletedAt: true, createdAt: true, updatedAt: true } }),
      db.query.materials.findMany({ columns: { id: true } }),
      db.query.articles.findMany({ columns: { id: true } }),
      db.query.users.findMany({ columns: { deletedAt: true, role: true, lastSignedIn: true } }),
      db.query.enrollments.findMany({ columns: { progress: true, enrolledAt: true } }),
    ]);

  const activeUsers = usersCount.filter(user => !user.deletedAt);
  const completed = enrollmentsCount.filter(e => e.progress === 100);
  const avgProgress =
    enrollmentsCount.length > 0
      ? Math.round(
          enrollmentsCount.reduce((acc, e) => acc + (e.progress || 0), 0) /
            enrollmentsCount.length
        )
      : 0;

  const roleCounts = activeUsers.reduce(
    (counts, user) => {
      if (isAdminRole(user.role)) counts.admin += 1;
      else if (user.role === "professor") counts.professor += 1;
      else counts.student += 1;
      return counts;
    },
    { admin: 0, professor: 0, student: 0 }
  );

  const monthFormatter = new Intl.DateTimeFormat("pt-BR", { month: "short" });
  const currentMonth = new Date();
  currentMonth.setDate(1);
  currentMonth.setHours(0, 0, 0, 0);
  const monthlyActivity = Array.from({ length: 6 }, (_, index) => {
    const monthStart = new Date(currentMonth);
    monthStart.setMonth(currentMonth.getMonth() - (5 - index));
    const nextMonth = new Date(monthStart);
    nextMonth.setMonth(monthStart.getMonth() + 1);

    const enrollments = enrollmentsCount.filter(enrollment => {
      const date = new Date(enrollment.enrolledAt);
      return date >= monthStart && date < nextMonth;
    }).length;

    const activeUsers = usersCount.filter(user => {
      if (user.deletedAt) return false;
      const date = new Date(user.lastSignedIn);
      return date >= monthStart && date < nextMonth;
    }).length;

    const coursesCreated = coursesCount.filter(course => {
      if (course.deletedAt) return false;
      const date = new Date(course.createdAt || course.updatedAt);
      return date >= monthStart && date < nextMonth;
    }).length;

    return {
      month: monthFormatter.format(monthStart).replace(".", ""),
      enrollments,
      activeUsers,
      coursesCreated,
    };
  });

  return {
    totalCourses: coursesCount.filter(course => !course.deletedAt).length,
    totalMaterials: materialsCount.length,
    totalArticles: articlesCount.length,
    totalUsers: activeUsers.length,
    totalEnrollments: enrollmentsCount.length,
    completedCourses: completed.length,
    averageProgress: avgProgress,
    roleCounts,
    monthlyActivity,
  };
}

// Article Comments & Ratings helpers
export async function getArticleComments(articleId: number) {
  try {
    const comments = await db
      .select()
      .from(schema.articleComments)
      .where(and(eq(schema.articleComments.articleId, articleId), ne(schema.articleComments.moderationStatus, "hidden"), ne(schema.articleComments.moderationStatus, "deleted")))
      .orderBy(desc(schema.articleComments.createdAt));
    const commentIds = comments.map((comment) => comment.id);
    const replies = commentIds.length
      ? await db
          .select({ id: schema.articleCommentReplies.id, commentId: schema.articleCommentReplies.commentId, message: schema.articleCommentReplies.message, createdAt: schema.articleCommentReplies.createdAt, authorName: schema.users.name })
          .from(schema.articleCommentReplies)
          .leftJoin(schema.users, eq(schema.articleCommentReplies.authorId, schema.users.id))
          .where(inArray(schema.articleCommentReplies.commentId, commentIds))
          .orderBy(desc(schema.articleCommentReplies.createdAt))
      : [];
    return comments.map((comment) => ({
      ...comment,
      replies: replies.filter((reply) => reply.commentId === comment.id).map((reply) => ({ ...reply, authorName: reply.authorName || "Professor Anderson Palafoz" })),
    }));
  } catch (err) {
    console.error("Error fetching article comments:", err);
    return [];
  }
}

export async function createArticleComment(data: {
  articleId: number;
  userName: string;
  userEmail?: string;
  rating: number;
  comment: string;
}) {
  return await db
    .insert(schema.articleComments)
    .values({
      articleId: data.articleId,
      userName: data.userName,
      userEmail: data.userEmail,
      rating: data.rating,
      comment: data.comment,
    })
    .returning();
}

export async function fulfillCoursePurchase(input: {
  userId: number;
  courseId: number;
  offerId?: number | null;
  stripeCheckoutSessionId: string;
  stripePaymentIntentId?: string | null;
  stripeCustomerId?: string | null;
}) {
  const insertedPurchase = await db
    .insert(schema.coursePurchases)
    .values({
      userId: input.userId,
      courseId: input.courseId,
      stripeCheckoutSessionId: input.stripeCheckoutSessionId,
      stripePaymentIntentId: input.stripePaymentIntentId || null,
      stripeCustomerId: input.stripeCustomerId || null,
      fulfilledAt: new Date(),
    })
    .onConflictDoNothing({
      target: schema.coursePurchases.stripeCheckoutSessionId,
    })
    .returning();

  const enrollment = await db.query.enrollments.findFirst({
    where: and(
      eq(schema.enrollments.userId, input.userId),
      eq(schema.enrollments.courseId, input.courseId)
    ),
  });
  if (!enrollment) {
    await db
      .insert(schema.enrollments)
      .values({
        userId: input.userId,
        courseId: input.courseId,
        status: "active",
        enrolledAt: new Date(),
      })
      .onConflictDoNothing();
  }
  if (input.offerId) {
    const offer = await db.query.courseOffers.findFirst({
      where: and(
        eq(schema.courseOffers.id, input.offerId),
        eq(schema.courseOffers.courseId, input.courseId),
        isNull(schema.courseOffers.deletedAt),
      ),
    });
    if (!offer) throw new Error("Oferta não encontrada durante o cumprimento do pagamento.");
    const user = await db.query.users.findFirst({ where: eq(schema.users.id, input.userId) });
    if (user) {
      await db.insert(schema.courseOfferStudents).values({
        offerId: offer.id,
        userId: user.id,
        name: user.name || user.email || "Aluno",
        email: user.email,
        status: "active",
      }).onConflictDoNothing();
    }
  }
  return {
    purchase: insertedPurchase[0] || null,
    alreadyFulfilled: insertedPurchase.length === 0,
  };
}

/**
 * Cumpre a compra paga de um material avulso (webhook do Stripe).
 * Segue o padrão de `fulfillCoursePurchase`: concessão idempotente (o índice
 * único (userId, materialId) de `manual_access_grants` + `onConflictDoNothing`
 * impede duplicar a concessão em reentregas do webhook) e sem duplicar nada
 * quando a sessão já foi cumprida.
 *
 * `manual_access_grants` é a única tabela do schema que registra concessão de
 * acesso a material por usuário — é o registro durável da compra, usado para
 * auditoria e reembolso. `grantedBy` é a conta administradora mais antiga
 * (a do seed, do Anderson): a concessão é automática, não manual, mas a
 * coluna é NOT NULL e o campo é usado em outro lugar apenas para o bloqueio
 * de exclusão de quem concedeu acessos — nunca como decisão de acesso.
 *
 * ATENÇÃO — lacuna fora deste arquivo: a rota de download
 * (`app/api/materials/[id]/download`) hoje NÃO consulta `manualAccessGrants`
 * (só `isPublic`, papel admin/professor e compra/matrícula do curso vinculado).
 * Ou seja, mesmo com a concessão registrada aqui, o comprador de um material
 * avulso (sem `courseId`) continua recebendo 403 no download até que aquela
 * rota passe a honrar a concessão. Isso precisa ser feito por outra frente.
 */
export async function fulfillMaterialPurchase(input: {
  userId: number;
  materialId: number;
  stripeCheckoutSessionId: string;
  stripePaymentIntentId?: string | null;
  stripeCustomerId?: string | null;
}) {
  const material = await db.query.materials.findFirst({
    where: eq(schema.materials.id, input.materialId),
  });
  if (!material || material.deletedAt) {
    throw new Error("Material não encontrado durante o cumprimento do pagamento.");
  }

  const existingGrant = await db.query.manualAccessGrants.findFirst({
    where: and(
      eq(schema.manualAccessGrants.userId, input.userId),
      eq(schema.manualAccessGrants.materialId, input.materialId),
    ),
  });
  if (existingGrant) {
    return { grant: existingGrant, alreadyFulfilled: true };
  }

  // Conta administradora mais antiga (seed) como responsável pelo registro da
  // concessão automática. Nunca é o comprador: `grantedBy` alimenta o bloqueio
  // de exclusão de quem concedeu acessos manuais a outras contas.
  const ownerAdmin = await db.query.users.findFirst({
    where: sql`${schema.users.role} in ('admin', 'super_admin')`,
    orderBy: asc(schema.users.id),
  });
  if (!ownerAdmin) {
    throw new Error("Nenhum administrador encontrado para registrar a concessão do material.");
  }

  const [grant] = await db
    .insert(schema.manualAccessGrants)
    .values({
      userId: input.userId,
      materialId: input.materialId,
      grantedBy: ownerAdmin.id,
      reason: `Compra via Stripe (sessão ${input.stripeCheckoutSessionId})`,
    })
    .onConflictDoNothing()
    .returning();
  return {
    grant: grant ?? (await db.query.manualAccessGrants.findFirst({
      where: and(
        eq(schema.manualAccessGrants.userId, input.userId),
        eq(schema.manualAccessGrants.materialId, input.materialId),
      ),
    })) ?? null,
    alreadyFulfilled: !grant,
  };
}

export async function getCoursePurchases(userId: number) {
  // Curso projetado (recibo): Drive/Stripe/redirect nunca saem daqui.
  return db
    .select({
      purchase: schema.coursePurchases,
      course: {
        id: schema.courses.id,
        title: schema.courses.title,
        level: schema.courses.level,
        imageUrl: schema.courses.imageUrl,
      },
    })
    .from(schema.coursePurchases)
    .innerJoin(
      schema.courses,
      eq(schema.coursePurchases.courseId, schema.courses.id)
    )
    .where(eq(schema.coursePurchases.userId, userId))
    .orderBy(desc(schema.coursePurchases.createdAt));
}

export async function getResumeLesson(userId: number, courseId: number) {
  const { getArchivedIds } = await import("@/lib/lifecycle-archive");
  const [archivedModules, archivedLessons] = await Promise.all([
    getArchivedIds("module"),
    getArchivedIds("lesson"),
  ]);
  const courseModules = (await db.query.modules.findMany({
    where: eq(schema.modules.courseId, courseId),
    orderBy: asc(schema.modules.order),
  })).filter((courseModule) => !archivedModules.has(courseModule.id));
  const lessonRows = [] as Array<typeof schema.lessons.$inferSelect>;
  for (const courseModule of courseModules) {
    const moduleLessons = await db.query.lessons.findMany({
      where: eq(schema.lessons.moduleId, courseModule.id),
      orderBy: asc(schema.lessons.order),
    });
    lessonRows.push(...moduleLessons.filter((lesson) => !archivedLessons.has(lesson.id)));
  }
  if (lessonRows.length === 0) return null;
  const lessonIds = lessonRows.map(lesson => lesson.id);
  const completedRows = await db.query.lessonProgress.findMany({
    where: and(
      eq(schema.lessonProgress.userId, userId),
      inArray(schema.lessonProgress.lessonId, lessonIds)
    ),
  });
  const completedIds = new Set(
    completedRows.filter(row => row.completed === 1).map(row => row.lessonId)
  );
  const next =
    lessonRows.find(lesson => !completedIds.has(lesson.id)) ||
    lessonRows[lessonRows.length - 1];
  const completedLessons = lessonRows.filter(lesson =>
    completedIds.has(lesson.id)
  ).length;
  return {
    lesson: next,
    completedLessons,
    totalLessons: lessonRows.length,
    percentage: exactCourseProgressPercent(completedLessons, lessonRows.length),
  };
}

// --- Materiais: Lixeira, Restauração e Exclusão Permanente ---

export async function getTrashMaterials(instructorId?: number) {
  const conditions = [isNotNull(schema.materials.deletedAt)];
  if (instructorId)
    conditions.push(eq(schema.materials.instructorId, instructorId));
  return await db
    .select()
    .from(schema.materials)
    .where(and(...conditions))
    .orderBy(desc(schema.materials.updatedAt));
}

export async function softDeleteMaterial(id: number) {
  return await db
    .update(schema.materials)
    .set({ deletedAt: new Date() })
    .where(eq(schema.materials.id, id))
    .returning();
}

export async function restoreMaterial(id: number) {
  return await db
    .update(schema.materials)
    .set({ deletedAt: null })
    .where(eq(schema.materials.id, id))
    .returning();
}

// --- Alunos/Usuários: Lixeira, Restauração e Exclusão Permanente ---
export async function getUsersList() {
  return await db
    .select()
    .from(schema.users)
    .where(isNull(schema.users.deletedAt))
    .orderBy(desc(schema.users.createdAt));
}

export async function getTrashUsers() {
  return await db
    .select()
    .from(schema.users)
    .where(isNotNull(schema.users.deletedAt))
    .orderBy(desc(schema.users.updatedAt));
}

export async function softDeleteUser(id: number) {
  return await db
    .update(schema.users)
    .set({ deletedAt: new Date() })
    .where(eq(schema.users.id, id))
    .returning();
}

export async function restoreUser(id: number) {
  return await db
    .update(schema.users)
    .set({ deletedAt: null })
    .where(eq(schema.users.id, id))
    .returning();
}

/**
 * Exclusão definitiva de um usuário e de todos os dados que pertencem
 * exclusivamente a ele. Roda em transação: ou tudo é limpo com sucesso e o
 * usuário é removido, ou nada é alterado.
 *
 * Antes de apagar qualquer coisa, verifica se o usuário é responsável por
 * conteúdo que pertence a OUTRAS pessoas (sessões de aula com chamada de
 * outros alunos, turmas externas com notas/materiais, concessões de acesso
 * ou cupons que ele criou). Nesses casos, a exclusão é bloqueada com uma
 * mensagem clara em vez de apagar ou corromper silenciosamente dados de
 * terceiros — é preciso reatribuir ou remover esse conteúdo primeiro.
 *
 * Tabelas com onDelete: "cascade" no schema (notifications, progresso de
 * materiais, gamificação, fórum, etc.) são limpas automaticamente pelo
 * próprio Postgres e não precisam de tratamento aqui.
 */
export async function deleteUserPermanently(id: number) {
  return await db.transaction(async (tx) => {
    const blockingChecks: Array<{
      rows: Array<{ id: number }>;
      message: string;
    }> = [
      {
        rows: await tx
          .select({ id: schema.classSessions.id })
          .from(schema.classSessions)
          .where(eq(schema.classSessions.teacherId, id))
          .limit(1),
        message:
          "Este usuário é professor de sessões de aula com chamada de outros alunos. Reatribua ou remova essas sessões antes de excluir definitivamente.",
      },
      {
        rows: await tx
          .select({ id: schema.externalClasses.id })
          .from(schema.externalClasses)
          .where(eq(schema.externalClasses.teacherId, id))
          .limit(1),
        message:
          "Este usuário é professor de turmas externas com alunos, notas ou materiais vinculados. Reatribua ou remova essas turmas antes de excluir definitivamente.",
      },
      {
        rows: await tx
          .select({ id: schema.manualAccessGrants.id })
          .from(schema.manualAccessGrants)
          .where(eq(schema.manualAccessGrants.grantedBy, id))
          .limit(1),
        message:
          "Este usuário concedeu acessos manuais a outras contas. Reatribua essas concessões antes de excluir definitivamente.",
      },
      {
        rows: await tx
          .select({ id: schema.coupons.id })
          .from(schema.coupons)
          .where(eq(schema.coupons.createdBy, id))
          .limit(1),
        message:
          "Este usuário criou cupons de desconto. Reatribua ou remova esses cupons antes de excluir definitivamente.",
      },
    ];

    for (const check of blockingChecks) {
      if (check.rows.length > 0) {
        throw new Error(check.message);
      }
    }

    // Referências de atribuição/autoria que podem ficar nulas sem perder o
    // registro principal (o registro em si pertence a outra entidade, não
    // ao usuário sendo excluído).
    await tx.update(schema.certificates).set({ signedBy: null }).where(eq(schema.certificates.signedBy, id));
    await tx.update(schema.lessonProgress).set({ approvedBy: null }).where(eq(schema.lessonProgress.approvedBy, id));
    await tx.update(schema.eventLogs).set({ userId: null }).where(eq(schema.eventLogs.userId, id));
    await tx.update(schema.userMedals).set({ awardedBy: null }).where(eq(schema.userMedals.awardedBy, id));
    await tx.update(schema.mediaAssets).set({ uploaderId: null }).where(eq(schema.mediaAssets.uploaderId, id));
    await tx.update(schema.forumPosts).set({ moderatedBy: null }).where(eq(schema.forumPosts.moderatedBy, id));
    await tx.update(schema.certificateTemplates).set({ createdBy: null }).where(eq(schema.certificateTemplates.createdBy, id));
    await tx.update(schema.materials).set({ instructorId: null }).where(eq(schema.materials.instructorId, id));

    // Dados pessoais que pertencem exclusivamente a este usuário.
    await tx.delete(schema.passwordResetTokens).where(eq(schema.passwordResetTokens.userId, id));
    await tx.delete(schema.progress).where(eq(schema.progress.userId, id));
    await tx.delete(schema.lessonProgress).where(eq(schema.lessonProgress.userId, id));
    await tx.delete(schema.userActivityProgress).where(eq(schema.userActivityProgress.userId, id));
    await tx.delete(schema.speakingAttempts).where(eq(schema.speakingAttempts.userId, id));
    await tx.delete(schema.wishlistItems).where(eq(schema.wishlistItems.userId, id));
    await tx.delete(schema.lessonNotes).where(eq(schema.lessonNotes.userId, id));
    await tx.delete(schema.courseReviews).where(eq(schema.courseReviews.userId, id));
    await tx.delete(schema.courseReviewReplies).where(eq(schema.courseReviewReplies.authorId, id));
    await tx.delete(schema.articleCommentReplies).where(eq(schema.articleCommentReplies.authorId, id));
    await tx
      .delete(schema.directMessages)
      .where(or(eq(schema.directMessages.senderId, id), eq(schema.directMessages.receiverId, id)));
    await tx.delete(schema.attendances).where(eq(schema.attendances.studentId, id));
    await tx.delete(schema.enrollments).where(eq(schema.enrollments.userId, id));
    await tx.delete(schema.certificates).where(eq(schema.certificates.userId, id));
    await tx.delete(schema.coursePurchases).where(eq(schema.coursePurchases.userId, id));

    return await tx.delete(schema.users).where(eq(schema.users.id, id)).returning();
  });
}

/**
 * Métricas comerciais e acadêmicas para o painel administrativo.
 * As compras representam pagamentos confirmados pelo webhook do Stripe;
 * nenhum valor é inventado quando não existem registros.
 */
export async function getAdminCommerceStats() {
  try {
    const purchases = await db
      .select({
        id: schema.coursePurchases.id,
        courseId: schema.coursePurchases.courseId,
        courseTitle: schema.courses.title,
        coursePrice: schema.courses.price,
        studentId: schema.coursePurchases.userId,
        studentName: schema.users.name,
        studentEmail: schema.users.email,
        purchasedAt: schema.coursePurchases.fulfilledAt,
        createdAt: schema.coursePurchases.createdAt,
      })
      .from(schema.coursePurchases)
      .innerJoin(
        schema.courses,
        eq(schema.coursePurchases.courseId, schema.courses.id)
      )
      .innerJoin(
        schema.users,
        eq(schema.coursePurchases.userId, schema.users.id)
      )
      .orderBy(desc(schema.coursePurchases.createdAt));

    const enrollments = await db
      .select({
        id: schema.enrollments.id,
        courseId: schema.enrollments.courseId,
        courseTitle: schema.courses.title,
        studentId: schema.enrollments.userId,
        studentName: schema.users.name,
        studentEmail: schema.users.email,
        progress: schema.enrollments.progress,
        status: schema.enrollments.status,
        enrolledAt: schema.enrollments.enrolledAt,
      })
      .from(schema.enrollments)
      .innerJoin(
        schema.courses,
        eq(schema.enrollments.courseId, schema.courses.id)
      )
      .innerJoin(schema.users, eq(schema.enrollments.userId, schema.users.id))
      .orderBy(desc(schema.enrollments.enrolledAt));

    const totalRevenue = purchases.reduce(
      (sum, purchase) => sum + Number(purchase.coursePrice || 0),
      0
    );
    const uniqueBuyers = new Set(purchases.map(purchase => purchase.studentId))
      .size;
    const courseAggregation = new Map<
      number,
      { courseId: number; title: string; purchases: number; revenue: number }
    >();

    for (const purchase of purchases) {
      const current = courseAggregation.get(purchase.courseId) || {
        courseId: purchase.courseId,
        title: purchase.courseTitle,
        purchases: 0,
        revenue: 0,
      };
      current.purchases += 1;
      current.revenue += Number(purchase.coursePrice || 0);
      courseAggregation.set(purchase.courseId, current);
    }

    return {
      commerceAvailable: true,
      salesSummary: {
        totalPurchases: purchases.length,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        currency: "BRL",
        revenueBasis: "current_course_price" as const,
        uniqueBuyers,
        totalEnrollments: enrollments.length,
      },
      topSellingCourses: Array.from(courseAggregation.values())
        .sort((a, b) => b.purchases - a.purchases || b.revenue - a.revenue)
        .slice(0, 5),
      recentPurchases: purchases.slice(0, 20).map(purchase => ({
        id: purchase.id,
        courseId: purchase.courseId,
        courseTitle: purchase.courseTitle,
        studentId: purchase.studentId,
        studentName: purchase.studentName || "Aluno sem nome informado",
        studentEmail: purchase.studentEmail || "E-mail não informado",
        amount: Number(Number(purchase.coursePrice || 0).toFixed(2)),
        status: "paid" as const,
        purchasedAt: purchase.purchasedAt || purchase.createdAt,
      })),
      recentEnrollments: enrollments.slice(0, 30).map(enrollment => ({
        id: enrollment.id,
        courseId: enrollment.courseId,
        courseTitle: enrollment.courseTitle,
        studentId: enrollment.studentId,
        studentName: enrollment.studentName || "Aluno sem nome informado",
        studentEmail: enrollment.studentEmail || "E-mail não informado",
        progress: enrollment.progress || 0,
        status: enrollment.status,
        enrolledAt: enrollment.enrolledAt,
      })),
    };
  } catch (error) {
    console.error("Error fetching admin commerce stats:", error);
    return {
      commerceAvailable: false,
      salesSummary: {
        totalPurchases: 0,
        totalRevenue: 0,
        currency: "BRL",
        revenueBasis: "unavailable" as const,
        uniqueBuyers: 0,
        totalEnrollments: 0,
      },
      topSellingCourses: [],
      recentPurchases: [],
      recentEnrollments: [],
    };
  }
}

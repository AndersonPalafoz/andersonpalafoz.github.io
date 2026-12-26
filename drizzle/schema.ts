import {
  pgTable,
  pgEnum,
  serial,
  varchar,
  text,
  timestamp,
  integer,
  boolean,
  uniqueIndex,
  index,
  jsonb,
  numeric,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// Enums
// Migração 0003 adicionou 'professor'; a 0091 adiciona 'super_admin' e atribui
// o papel à conta principal. O runtime também garante o valor de forma
// idempotente (lib/super-admin-schema.ts) porque migração de arquivo já ficou
// sem aplicar em produção.
export const roleEnum = pgEnum("role", ["user", "professor", "admin", "super_admin"]);
export const approvalStatusEnum = pgEnum("approval_status", [
  "pending",
  "approved",
  "rejected",
]);
export const enrollmentStatusEnum = pgEnum("enrollment_status", [
  "active",
  "completed",
  "paused",
  "cancelled",
]);
export const activityTypeEnum = pgEnum("activity_type", [
  "quiz",
  "exercise",
  "assignment",
  "speaking",
  "listening",
  // Fase 4 (writing): valor adicionado pela migração aditiva separada
  // docs/migrations-pendentes/0096_fases4_6_writing_esa.sql (gate próprio).
  "writing",
]);
export const progressStatusEnum = pgEnum("progress_status", [
  "pending",
  "in_progress",
  "completed",
]);
export const lessonProgressApprovalStatusEnum = pgEnum(
  "lesson_progress_approval_status",
  ["pending", "approved", "rejected"]
);

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = pgTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: serial("id").primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  socialName: varchar("socialName", { length: 160 }),
  cpf: varchar("cpf", { length: 20 }),
  email: varchar("email", { length: 320 }),
  passwordHash: text("passwordHash"),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  stripeCustomerId: varchar("stripeCustomerId", { length: 255 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: roleEnum("role").notNull().default("user"), // user, professor, admin
  requestedRole: varchar("requestedRole", { length: 32 }).default("student"), // student, professor
  approvalStatus: approvalStatusEnum("approvalStatus")
    .notNull()
    .default("pending"), // pending, approved, rejected
  phone: varchar("phone", { length: 32 }), // celular
  location: varchar("location", { length: 120 }),
  bio: text("bio"),
  teacherId: integer("teacherId"),
  /** URL/key do avatar armazenado externamente; nenhum byte de imagem é salvo no banco. */
  avatarUrl: varchar("avatarUrl", { length: 1000 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  /** Soft delete: mantém o histórico do usuário e permite recuperação pelo super-admin. */
  deletedAt: timestamp("deletedAt"),
  },
  table => ({
    // Uma conta viva por e-mail (sem diferenciar maiúsculas): identidade
    // duplicável era a raiz de ficha duplicada. Migração 0091 só cria a
    // trava se não houver duplicado em produção.
    usersEmailUnique: uniqueIndex("users_email_unique_idx")
      .on(sql`lower(${table.email})`)
      .where(sql`${table.email} IS NOT NULL AND ${table.deletedAt} IS NULL`),
    // Um Stripe Customer estável por usuário (Lote 3, migração 0105): o
    // mesmo Customer nunca pertence a duas contas. A migração só cria a
    // trava se não houver duplicado em produção.
    usersStripeCustomerUnique: uniqueIndex("users_stripe_customer_unique_idx")
      .on(table.stripeCustomerId)
      .where(sql`${table.stripeCustomerId} IS NOT NULL`),
  })
);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("userId")
    .notNull()
    .references(() => users.id),
  tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;

/**
 * Convite de professor (migração 0100; runtime também garante a tabela de
 * forma idempotente em lib/teacher-invite.ts). Só concede o papel
 * `professor` no aceite autenticado com o mesmo e-mail; token guardado
 * apenas como SHA-256, expira em 7 dias, uso único e revogável.
 */
export const teacherInvites = pgTable("teacher_invites", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 320 }).notNull(),
  name: varchar("name", { length: 180 }).notNull(),
  tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
  invitedByEmail: varchar("invitedByEmail", { length: 320 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  acceptedAt: timestamp("acceptedAt"),
  acceptedUserId: integer("acceptedUserId").references(() => users.id, { onDelete: "set null" }),
  revokedAt: timestamp("revokedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TeacherInvite = typeof teacherInvites.$inferSelect;

/**
 * Estado de segurança por usuário, em tabela separada de propósito: coluna
 * nova em `users` quebraria toda consulta completa antes da migração aplicar
 * em produção (foi o que aconteceu com materials.price). `sessionVersion`
 * sobe a cada troca/reset de senha; o JWT carrega a versão do login e o
 * callback `jwt` invalida token com versão antiga.
 */
export const userSecurityState = pgTable("user_security_state", {
  userId: integer("userId")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  sessionVersion: integer("session_version").notNull().default(0),
  /**
   * Quando o controle do e-mail foi provado (migração 0105; runtime também
   * garante a coluna em lib/email-verification.ts). Nulo = conta de senha
   * criada sem provar o e-mail: não pode ser aprovada sem confirmação
   * explícita da administração, não aceita convite de professor e, se o
   * dono entrar com Google verificado, a senha pré-criada é invalidada
   * (pré-sequestro de conta, auditoria de 26/12/2026).
   */
  emailVerifiedAt: timestamp("email_verified_at"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
export type UserSecurityState = typeof userSecurityState.$inferSelect;

/**
 * Tokens de verificação de e-mail (migração 0105; runtime também garante a
 * tabela em lib/email-verification.ts). Mesmo padrão do reset de senha:
 * só o SHA-256 é guardado, expira, uso único e emissão nova invalida os
 * anteriores.
 */
export const emailVerificationTokens = pgTable("email_verification_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type EmailVerificationToken = typeof emailVerificationTokens.$inferSelect;

/**
 * Courses table - Cursos disponíveis na plataforma
 */
export const courses = pgTable("courses", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  level: varchar("level", { length: 50 }).notNull(), // CEFR curto ou rótulo descritivo, como Intermediário (B1)
  category: varchar("category", { length: 120 }),
  modules: integer("modules").default(0),
  instructor: varchar("instructor", { length: 255 }).default(
    "Anderson Palafoz"
  ),
  modality: varchar("modality", { length: 32 }).default("individual"),
  isFree: boolean("isFree").default(true).notNull(),
  price: numeric("price", { precision: 10, scale: 2 }).default("0"),
  imageUrl: varchar("imageUrl", { length: 1000 }),
  audioUrl: varchar("audioUrl", { length: 1000 }),
  videoUrl: varchar("videoUrl", { length: 1000 }),
  stripeProductId: varchar("stripeProductId", { length: 255 }),
  stripePriceId: varchar("stripePriceId", { length: 255 }),
  /** Links externos de materiais complementares hospedados no Google Drive. */
  googleDriveLinks: text("googleDriveLinks"),
  classDays: varchar("class_days", { length: 255 }),
  classTime: varchar("class_time", { length: 100 }),
  workloadHours: integer("workload_hours").default(40),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  durationType: varchar("duration_type", { length: 32 }).default("semester"), // calendar_period, annual, semester, workload, custom
  durationValue: integer("duration_value"),
  durationUnit: varchar("duration_unit", { length: 24 }), // monthly, bimonthly, quarterly, semester, annual, hours, custom
  maxAbsencePercent: integer("max_absence_percent").default(25),
  hasUnits: boolean("has_units").notNull().default(false),
  unitCount: integer("unit_count").default(1),
  gradingScope: varchar("grading_scope", { length: 16 }).notNull().default("course"), // course ou unit
  passingAverage: varchar("passing_average", { length: 8 }).notNull().default("5"),
  unitPassingAverages: text("unit_passing_averages"), // JSON: {"1":5,"2":6}
  courseType: integer("course_type").default(1).notNull(),
  // Eixo de finalidade pedagógica (migração 0094, fundação local 23/12/2026):
  // tradicional | fins_especificos; nulo = ainda não classificado.
  // Ver lib/course-purposes.ts. Não confundir com courseType (entrega).
  purpose: varchar("purpose", { length: 32 }),
  espArea: varchar("esp_area", { length: 64 }),
  targetOutcome: text("target_outcome"),
  // Plano de curso estruturado (lib/course-layers.ts CoursePlan).
  syllabus: jsonb("syllabus"),
  externalRedirectUrl: varchar("external_redirect_url", { length: 1000 }),
  syncModality: varchar("sync_modality", { length: 64 }).default("none"),
  // Publicação do curso (migração 0104): draft não aparece na vitrine nem
  // vende/matricula; archived sai de circulação sem apagar histórico.
  status: varchar("status", { length: 16 }).notNull().default("published"),
  founderPrice: numeric("founder_price", { precision: 10, scale: 2 }),
  billingPeriod: varchar("billing_period", { length: 16 }),
  minStudents: integer("min_students"),
  maxStudents: integer("max_students"),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type Course = typeof courses.$inferSelect;
export type InsertCourse = typeof courses.$inferInsert;

/**
 * Purchases are local fulfillment references; payment state and receipt details remain in Stripe.
 */
export const coursePurchases = pgTable("course_purchases", {
  id: serial("id").primaryKey(),
  userId: integer("userId")
    .notNull()
    .references(() => users.id),
  courseId: integer("courseId")
    .notNull()
    .references(() => courses.id),
  stripeCheckoutSessionId: varchar("stripeCheckoutSessionId", { length: 255 })
    .notNull()
    .unique(),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 255 }),
  stripeCustomerId: varchar("stripeCustomerId", { length: 255 }),
  fulfilledAt: timestamp("fulfilledAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CoursePurchase = typeof coursePurchases.$inferSelect;
export type InsertCoursePurchase = typeof coursePurchases.$inferInsert;

/**
 * Enrollments table - Inscrições de alunos em cursos
 */
export const enrollments = pgTable(
  "enrollments",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: integer("courseId")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    progress: integer("progress").default(0).notNull(), // 0-100
    currentModule: integer("currentModule").default(0).notNull(),
    status: enrollmentStatusEnum("status").notNull().default("active"),
    enrolledAt: timestamp("enrolledAt").defaultNow().notNull(),
    completedAt: timestamp("completedAt"),
  },
  table => ({
    userCourseIdentity: uniqueIndex("enrollments_user_course_unique_idx").on(
      table.userId,
      table.courseId
    ),
  })
);

export type Enrollment = typeof enrollments.$inferSelect;
export type InsertEnrollment = typeof enrollments.$inferInsert;

/**
 * Materials table - Materiais educacionais (worksheets, slides, etc)
 */
export const materials = pgTable("materials", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  category: varchar("category", { length: 100 }).notNull(), // Worksheets, Slides, Áudios, etc
  level: varchar("level", { length: 10 }).notNull(), // A1-C2
  fileUrl: varchar("fileUrl", { length: 500 }),
  lessonId: integer("lessonId").references(() => lessons.id),
  downloads: integer("downloads").default(0).notNull(),
  isPublic: boolean("isPublic").default(true).notNull(),
  courseId: integer("courseId").references(() => courses.id),
  instructorId: integer("instructorId").references(() => users.id),
  // Camadas pedagógicas (migração 0094): sessão/fase/audiência do material.
  // audience nulo = material antigo do aluno; gabarito/rubrica/slides do
  // professor são sempre do professor (lib/course-layers.ts).
  sessionId: integer("sessionId").references(() => courseSessions.id, { onDelete: "set null" }),
  phase: varchar("phase", { length: 16 }),
  audience: varchar("audience", { length: 16 }),
  kind: varchar("kind", { length: 32 }),
  version: integer("version").notNull().default(1),
  printInClass: boolean("print_in_class").notNull().default(false),
  downloadable: boolean("downloadable").notNull().default(true),
  altText: text("alt_text"),
  /**
   * Preço avulso do material em reais (ex.: "19.90"). Sem preço definido
   * (nulo ou "0") o material NÃO é vendido avulso: o checkout recusa e o
   * webhook não cumpre. O material continua incluído no curso ao qual
   * pertence (`courseId`) para quem compra o curso. Decisão do Anderson em
   * 10/12/2026: cada material tem o seu próprio preço — nada de valor fixo
   * único para todos. `stripePriceId` segue o mesmo padrão dos cursos
   * (`ensureCoursePrice`): o preço do Stripe é criado a partir deste valor
   * e reutilizado nas compras seguintes.
   */
  price: numeric("price", { precision: 10, scale: 2 }).default("0"),
  stripeProductId: varchar("stripeProductId", { length: 255 }),
  stripePriceId: varchar("stripePriceId", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});

export type Material = typeof materials.$inferSelect;
export type InsertMaterial = typeof materials.$inferInsert;

export const materialProgress = pgTable(
  "material_progress",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    materialId: integer("materialId")
      .notNull()
      .references(() => materials.id, { onDelete: "cascade" }),
    completed: boolean("completed").default(false).notNull(),
    completedAt: timestamp("completedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  },
  table => ({
    userMaterialIdentity: uniqueIndex("material_progress_user_material_idx").on(
      table.userId,
      table.materialId
    ),
  })
);
export type MaterialProgress = typeof materialProgress.$inferSelect;
export type InsertMaterialProgress = typeof materialProgress.$inferInsert;

export const savedMaterials = pgTable(
  "saved_materials",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    materialId: integer("materialId")
      .notNull()
      .references(() => materials.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    userMaterialIdentity: uniqueIndex("saved_materials_user_material_idx").on(
      table.userId,
      table.materialId
    ),
  })
);
export type SavedMaterial = typeof savedMaterials.$inferSelect;
export type InsertSavedMaterial = typeof savedMaterials.$inferInsert;

/**
 * Articles table - Blog e Knowledge Hub
 */
export const articles = pgTable("articles", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 255 }).notNull().unique(),
  content: text("content"),
  category: varchar("category", { length: 100 }),
  readingTime: serial("readingTime"), // em minutos
  published: timestamp("published"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});

export type Article = typeof articles.$inferSelect;
export type InsertArticle = typeof articles.$inferInsert;

/**
 * Certificates table - Certificados de conclusão
 */
export const certificates = pgTable("certificates", {
  id: serial("id").primaryKey(),
  /** Nulo para destinatários externos sem conta na plataforma. */
  userId: integer("userId").references(() => users.id),
  courseId: integer("courseId").notNull(),
  /** Identidade independente do destinatário quando userId é nulo. */
  recipientName: varchar("recipientName", { length: 255 }),
  recipientEmail: varchar("recipientEmail", { length: 320 }),
  recipientCpf: varchar("recipientCpf", { length: 20 }),
  level: varchar("level", { length: 50 }).notNull(),
  issuedAt: timestamp("issuedAt").defaultNow().notNull(),
  certificateUrl: varchar("certificateUrl", { length: 500 }),
  certificateCode: varchar("certificateCode", { length: 64 }),
  signatureType: varchar("signatureType", { length: 16 })
    .notNull()
    .default("none"),
  signedPdfUrl: varchar("signedPdfUrl", { length: 500 }),
  signedAt: timestamp("signedAt"),
  signedBy: integer("signedBy").references(() => users.id),
  /** Template selecionado para a emissão; pode ser interno ou institucional externo. */
  certificateTemplateId: integer("certificateTemplateId"),
  /** Decisão explícita do administrador sobre a logo do site para esta emissão. */
  includeSiteBranding: boolean("includeSiteBranding").notNull().default(true),
});

export const certificateSignatureTypes = ["none", "manual", "govbr"] as const;
export type CertificateSignatureType =
  (typeof certificateSignatureTypes)[number];
export type Certificate = typeof certificates.$inferSelect;

/**
 * Revogação de certificado em tabela separada (mesmo motivo de
 * user_security_state: nenhuma coluna nova em `certificates`). Certificado
 * revogado continua existindo para auditoria, mas a verificação pública
 * responde inválido e não entrega o PDF.
 */
export const certificateRevocations = pgTable("certificate_revocations", {
  certificateId: integer("certificate_id")
    .primaryKey()
    .references(() => certificates.id, { onDelete: "cascade" }),
  revokedAt: timestamp("revoked_at").defaultNow().notNull(),
  revokedBy: integer("revoked_by").references(() => users.id, { onDelete: "set null" }),
  reason: text("reason"),
});
export type CertificateRevocation = typeof certificateRevocations.$inferSelect;
export type InsertCertificate = typeof certificates.$inferInsert;

/**
 * Activities table - Atividades e tarefas
 */
export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  courseId: serial("courseId").notNull(),
  offerId: integer("offerId").references(() => courseOffers.id, { onDelete: "set null" }),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  type: activityTypeEnum("type").notNull(),
  dueDate: timestamp("dueDate"),
  // Amarração aula a aula (migração 0094): atividade ligada à sessão/fase.
  sessionId: integer("sessionId").references(() => courseSessions.id, { onDelete: "set null" }),
  phase: varchar("phase", { length: 16 }),
  required: boolean("required").notNull().default(true),
  graded: boolean("graded").notNull().default(false),
  // Fase 5 (ESA): etapa declarada engage|study|activate; nula = não declarada
  // (a tela infere pelo tipo só para exibição, sem gravar inferência).
  esaStage: varchar("esaStage", { length: 16 }),
  // Vínculo explícito atividade↔aula/sessão (fim da gambiarra metadata.lessonId;
  // a migração faz backfill a partir do metadata existente).
  lessonId: integer("lessonId"),
  metadata: jsonb("metadata")
    .$type<{
      tag?: string;
      status?: "pending" | "completed";
      subtasks?: Array<{ id: string; title: string; completed: boolean }>;
      attachments?: Array<{ id: string; name: string; url: string }>;
      order?: number;
      assignedStudentIds?: number[];
      lessonId?: number;
      esaStage?: "engage" | "study" | "activate";
      writing?: {
        genre?: string | null;
        objective?: string | null;
        minWords?: number | null;
        maxWords?: number | null;
      };
    }>()
    .default({}),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Activity = typeof activities.$inferSelect;
export type InsertActivity = typeof activities.$inferInsert;

/**
 * User Activity Progress - Progresso do aluno em atividades
 */
export const userActivityProgress = pgTable("userActivityProgress", {
  id: serial("id").primaryKey(),
  userId: serial("userId").notNull(),
  activityId: serial("activityId").notNull(),
  status: progressStatusEnum("status").notNull().default("pending"),
  // Nota vazia = null (nunca 0/100 nem sequence): speaking/listening sem
  // correção do professor ficam sem nota. Migração 0095 converte o antigo
  // serial NOT NULL em integer nullable sem apagar notas existentes.
  score: integer("score"),
  audioResponseUrl: varchar("audioResponseUrl", { length: 500 }),
  teacherFeedback: text("teacherFeedback"),
  teacherAudioFeedbackUrl: varchar("teacherAudioFeedbackUrl", { length: 1000 }),
  submittedAt: timestamp("submittedAt"),
  completedAt: timestamp("completedAt"),
});

export type UserActivityProgress = typeof userActivityProgress.$inferSelect;
export type InsertUserActivityProgress =
  typeof userActivityProgress.$inferInsert;

/**
 * Speaking attempts - histórico não destrutivo de gravações e feedbacks
 */
export const speakingAttempts = pgTable(
  "speaking_attempts",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId").notNull(),
    activityId: integer("activityId").notNull(),
    attemptNumber: integer("attemptNumber").notNull().default(1),
    audioResponseUrl: varchar("audioResponseUrl", { length: 1000 }).notNull(),
    transcript: text("transcript"),
    aiScore: integer("aiScore"),
    aiFeedback: text("aiFeedback"),
    aiSuggestions: text("aiSuggestions"),
    teacherFeedback: text("teacherFeedback"),
    teacherAudioFeedbackUrl: varchar("teacherAudioFeedbackUrl", {
      length: 1000,
    }),
    submittedAt: timestamp("submittedAt").defaultNow().notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    speakingAttemptIdentity: uniqueIndex("speaking_attempt_identity_idx").on(
      table.userId,
      table.activityId,
      table.attemptNumber
    ),
  })
);

export type SpeakingAttempt = typeof speakingAttempts.$inferSelect;
export type InsertSpeakingAttempt = typeof speakingAttempts.$inferInsert;

/**
 * Writing attempts (Fase 4) - histórico não destrutivo de textos e feedback.
 * Rascunho de autosave é a linha attemptNumber=0/status='draft'; entregar
 * converte o rascunho na próxima versão numerada, sem apagar versões
 * anteriores. score nulo = sem nota (nunca 0 nem padrão); rubric é o molde
 * de 5 níveis de lib/writing.ts e não gera nota.
 */
export const writingAttempts = pgTable(
  "writing_attempts",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId").notNull(),
    activityId: integer("activityId").notNull(),
    attemptNumber: integer("attemptNumber").notNull().default(0),
    status: varchar("status", { length: 32 }).notNull().default("draft"),
    bodyText: text("bodyText").notNull().default(""),
    wordCount: integer("wordCount").notNull().default(0),
    teacherFeedback: text("teacherFeedback"),
    rubric: jsonb("rubric").$type<{
      taskCoherence: number | null;
      vocabulary: number | null;
      grammar: number | null;
      spelling: number | null;
    } | null>(),
    score: integer("score"),
    submittedAt: timestamp("submittedAt"),
    feedbackAt: timestamp("feedbackAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  },
  table => ({
    writingAttemptIdentity: uniqueIndex("writing_attempt_identity_idx").on(
      table.userId,
      table.activityId,
      table.attemptNumber
    ),
    writingQueue: index("writing_attempts_queue_idx").on(table.status, table.submittedAt),
  })
);

export type WritingAttempt = typeof writingAttempts.$inferSelect;
export type InsertWritingAttempt = typeof writingAttempts.$inferInsert;

/**
 * Modules table - Módulos de um curso
 */
export const modules = pgTable("modules", {
  id: serial("id").primaryKey(),
  courseId: serial("courseId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  order: integer("order").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type Module = typeof modules.$inferSelect;
export type InsertModule = typeof modules.$inferInsert;

/**
 * Course Sessions - Sessão planejada da trilha aula a aula (migração 0094).
 * Não confundir com class_sessions (encontro no calendário, com chamada):
 * aqui mora o passo da trilha — objetivo, plano de aula e roteiro do
 * professor. objectiveTeacher/scriptSteps/planB nunca vão para o aluno.
 */
export const courseSessions = pgTable(
  "course_sessions",
  {
    id: serial("id").primaryKey(),
    courseId: integer("courseId").notNull().references(() => courses.id, { onDelete: "cascade" }),
    moduleId: integer("moduleId").references(() => modules.id, { onDelete: "set null" }),
    lessonId: integer("lessonId").references(() => lessons.id, { onDelete: "set null" }),
    order: integer("order").notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    objectiveStudent: text("objective_student"),
    objectiveTeacher: text("objective_teacher"),
    content: text("content"),
    assessment: text("assessment"),
    scriptSteps: jsonb("script_steps"),
    planB: text("plan_b"),
    durationMinutes: integer("duration_minutes"),
    status: varchar("status", { length: 16 }).notNull().default("draft"), // draft | ready
    version: integer("version").notNull().default(1),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
    deletedAt: timestamp("deleted_at"),
  },
  table => ({
    // Parcial, igual à migração 0094: sessão excluída (soft) não trava a ordem.
    courseOrderIdentity: uniqueIndex("course_sessions_course_order_idx")
      .on(table.courseId, table.order)
      .where(sql`${table.deletedAt} IS NULL`),
  })
);

export type CourseSession = typeof courseSessions.$inferSelect;
export type InsertCourseSession = typeof courseSessions.$inferInsert;

/**
 * Lessons table - Aulas dentro de um módulo
 */
export const lessons = pgTable("lessons", {
  id: serial("id").primaryKey(),
  moduleId: serial("moduleId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  videoUrl: varchar("videoUrl", { length: 500 }),
  audioUrl: varchar("audioUrl", { length: 1000 }),
  duration: integer("duration"), // em minutos
  order: integer("order").notNull(),
  content: text("content"), // conteúdo em markdown
  // Fase 5 (ESA): etapa predominante da aula/sessão, reflexão final curta e
  // evidência mínima configurável. evidenceConfig nulo/desligado é o padrão:
  // concluir e certificado NÃO travam sem decisão explícita (D-E1).
  esaStage: varchar("esaStage", { length: 16 }),
  reflectionPrompt: text("reflectionPrompt"),
  evidenceConfig: jsonb("evidenceConfig").$type<{
    required: boolean;
    kinds: Array<"reflection" | "speaking" | "writing" | "listening" | "quiz">;
  } | null>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type Lesson = typeof lessons.$inferSelect;
export type InsertLesson = typeof lessons.$inferInsert;

/**
 * Lesson Progress - Progresso do aluno em aulas
 */
export const lessonProgress = pgTable(
  "lessonProgress",
  {
    id: serial("id").primaryKey(),
    userId: serial("userId").notNull(),
    lessonId: serial("lessonId").notNull(),
    completed: integer("completed").default(0), // 0 ou 1
    watchedDuration: integer("watchedDuration").default(0), // em segundos
    completedAt: timestamp("completedAt"),
    approvalStatus: lessonProgressApprovalStatusEnum("approvalStatus")
      .notNull()
      .default("pending"),
    approvedBy: integer("approvedBy").references(() => users.id),
    approvedAt: timestamp("approvedAt"),
    approvalNote: text("approvalNote"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  },
  table => ({
    userLessonIdentity: uniqueIndex("lesson_progress_user_lesson_idx").on(
      table.userId,
      table.lessonId
    ),
  })
);

export type LessonProgress = typeof lessonProgress.$inferSelect;
export type InsertLessonProgress = typeof lessonProgress.$inferInsert;

/**
 * Progress table - Rastreamento de progresso do aluno em cursos
 */
export const progress = pgTable("progress", {
  id: serial("id").primaryKey(),
  userId: integer("userId")
    .notNull()
    .references(() => users.id),
  courseId: integer("courseId")
    .notNull()
    .references(() => courses.id),
  enrollmentId: integer("enrollmentId").references(() => enrollments.id),
  lessonsCompleted: integer("lessonsCompleted").default(0),
  totalLessons: integer("totalLessons").default(0),
  percentageCompleted: integer("percentageCompleted").default(0),
  status: progressStatusEnum("status").default("pending"),
  startedAt: timestamp("startedAt").defaultNow(),
  completedAt: timestamp("completedAt"),
  lastAccessedAt: timestamp("lastAccessedAt").defaultNow(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type Progress = typeof progress.$inferSelect;
export type InsertProgress = typeof progress.$inferInsert;

/**
 * Admin Audit Logs table - Histórico de atividades administrativas do super-admin
 */
export const adminAuditLogs = pgTable("admin_audit_logs", {
  id: serial("id").primaryKey(),
  adminEmail: varchar("adminEmail", { length: 320 }).notNull(),
  action: varchar("action", { length: 64 }).notNull(), // approve, reject, role_change, soft_delete, restore, create
  targetName: text("targetName"),
  targetEmail: varchar("targetEmail", { length: 320 }),
  details: text("details"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AdminAuditLog = typeof adminAuditLogs.$inferSelect;
export type InsertAdminAuditLog = typeof adminAuditLogs.$inferInsert;

/**
 * Contact Messages table - mensagens enviadas pelo formulário público de contato.
 */
export const contactMessages = pgTable("contact_messages", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  subject: varchar("subject", { length: 160 }).notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false).notNull(),
  readAt: timestamp("readAt"),
  adminReply: text("admin_reply"),
  repliedAt: timestamp("replied_at"),
  repliedBy: varchar("replied_by", { length: 320 }),
  deletedAt: timestamp("deletedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ContactMessageRecord = typeof contactMessages.$inferSelect;
export type InsertContactMessage = typeof contactMessages.$inferInsert;

export const contactRateLimits = pgTable(
  "contact_rate_limits",
  {
    keyHash: text("key_hash").primaryKey(),
    windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(),
    requestCount: integer("request_count").notNull().default(0),
  },
  (table) => [index("contact_rate_limits_window_started_at_idx").on(table.windowStartedAt)],
);

/**
 * Direct Messages table - mensagens diretas entre alunos e professores.
 */
export const directMessages = pgTable("direct_messages", {
  id: serial("id").primaryKey(),
  senderId: integer("senderId")
    .notNull()
    .references(() => users.id),
  receiverId: integer("receiverId")
    .notNull()
    .references(() => users.id),
  subject: varchar("subject", { length: 200 }).notNull(),
  body: text("body").notNull(),
  isRead: boolean("is_read").default(false).notNull(),
  readAt: timestamp("readAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type DirectMessageRecord = typeof directMessages.$inferSelect;
export type InsertDirectMessage = typeof directMessages.$inferInsert;

// Novos Enums para Multimídia, Modalidade e Trilha de Eventos
export const modalityEnum = pgEnum("modality", [
  "individual",
  "group",
  "hybrid",
]);
export const sessionStatusEnum = pgEnum("session_status", [
  "scheduled",
  "completed",
  "cancelled",
]);
export const eventTypeEnum = pgEnum("event_type", [
  "login",
  "material_submission",
  "activity_complete",
  "course_enroll",
  "role_change",
  "legacy_fallback_read",
]);
export const attendanceStatusEnum = pgEnum("attendance_status", [
  "present",
  "absent",
  "justified",
]);

/**
 * Class Sessions table - Aulas/Sessões (individuais ou em grupo) para controle de chamada
 */
export const classSessions = pgTable("class_sessions", {
  id: serial("id").primaryKey(),
  courseId: integer("courseId").references(() => courses.id),
  offerId: integer("offerId").references(() => courseOffers.id),
  // Encontro aponta para a sessão planejada da trilha (migração 0094).
  plannedSessionId: integer("planned_session_id").references(() => courseSessions.id, { onDelete: "set null" }),
  teacherId: integer("teacherId")
    .notNull()
    .references(() => users.id),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  modality: modalityEnum("modality").notNull().default("individual"),
  scheduledAt: timestamp("scheduledAt").notNull(),
  durationMinutes: integer("durationMinutes").default(60),
  status: sessionStatusEnum("status").notNull().default("scheduled"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type ClassSession = typeof classSessions.$inferSelect;
export type InsertClassSession = typeof classSessions.$inferInsert;

/**
 * Attendances table - Chamada e presença dos alunos nas sessões
 */
export const attendances = pgTable("attendances", {
  id: serial("id").primaryKey(),
  sessionId: integer("sessionId")
    .notNull()
    .references(() => classSessions.id, { onDelete: "cascade" }),
  studentId: integer("studentId")
    .notNull()
    .references(() => users.id),
  present: boolean("present").default(true).notNull(),
  status: attendanceStatusEnum("status").notNull().default("present"),
  notes: text("notes"),
  recordedAt: timestamp("recordedAt").defaultNow().notNull(),
});

export type Attendance = typeof attendances.$inferSelect;
export type InsertAttendance = typeof attendances.$inferInsert;

/**
 * Event Logs table - Trilha de auditoria para logins, submissões e atividades
 */
export const eventLogs = pgTable("event_logs", {
  id: serial("id").primaryKey(),
  userId: integer("userId").references(() => users.id),
  userEmail: varchar("userEmail", { length: 320 }),
  eventType: eventTypeEnum("eventType").notNull(),
  details: text("details"),
  ipAddress: varchar("ipAddress", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type EventLog = typeof eventLogs.$inferSelect;
export type InsertEventLog = typeof eventLogs.$inferInsert;

/**
 * Article Comments & Ratings table - Comentários e avaliações por estrelas em artigos do blog.
 */
export const articleComments = pgTable("article_comments", {
  id: serial("id").primaryKey(),
  articleId: integer("articleId")
    .notNull()
    .references(() => articles.id, { onDelete: "cascade" }),
  userName: varchar("userName", { length: 160 }).notNull(),
  userEmail: varchar("userEmail", { length: 320 }),
  rating: integer("rating").notNull().default(5), // 1 a 5 estrelas
    comment: text("comment").notNull(),
    moderationStatus: varchar("moderation_status", { length: 20 }).notNull().default("visible"), // visible, hidden, deleted
    moderatedAt: timestamp("moderated_at"),
    moderatedBy: integer("moderated_by").references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ArticleComment = typeof articleComments.$inferSelect;
export type InsertArticleComment = typeof articleComments.$inferInsert;

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 64 }).notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  message: text("message").notNull(),
  metadata: text("metadata"),
  readAt: timestamp("readAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;

export const courseReviewReplies = pgTable("course_review_replies", {
  id: serial("id").primaryKey(),
  reviewId: integer("reviewId")
    .notNull()
    .references(() => courseReviews.id, { onDelete: "cascade" }),
  authorId: integer("authorId")
    .notNull()
    .references(() => users.id),
  message: text("message").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type CourseReviewReply = typeof courseReviewReplies.$inferSelect;
export type InsertCourseReviewReply = typeof courseReviewReplies.$inferInsert;

export const wishlistItems = pgTable(
  "wishlist_items",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id),
    courseId: integer("courseId")
      .notNull()
      .references(() => courses.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    userCourseIdentity: uniqueIndex("wishlist_user_course_idx").on(
      table.userId,
      table.courseId
    ),
  })
);
export type WishlistItem = typeof wishlistItems.$inferSelect;

export const lessonNotes = pgTable(
  "lesson_notes",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id),
    lessonId: integer("lessonId")
      .notNull()
      .references(() => lessons.id),
    note: text("note").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
    // Quando um administrador exclui a anotação de um aluno (em vez do
    // próprio aluno), o texto original é preservado para fins de auditoria,
    // mas o conteúdo não é mais exibido ao aluno — a interface mostra um
    // aviso "Excluído por um administrador" no lugar.
    deletedByAdminAt: timestamp("deletedByAdminAt"),
    deletedByAdminEmail: text("deletedByAdminEmail"),
  },
  table => ({
    userLessonIdentity: uniqueIndex("lesson_notes_user_lesson_idx").on(
      table.userId,
      table.lessonId
    ),
  })
);
export type LessonNote = typeof lessonNotes.$inferSelect;

/**
 * Vocabulário pessoal do aluno (palavra clicável + flashcards).
 * Antes vivia só no localStorage do aparelho; a tabela guarda a lista
 * na conta para valer em qualquer aparelho. Migração 0099 (preparada,
 * aplicar com PITR antes de depender dela — o cliente mantém a lista
 * local como reserva enquanto a tabela não existe).
 */
export const userVocabulary = pgTable(
  "user_vocabulary",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    word: varchar("word", { length: 80 }).notNull(),
    translationPt: varchar("translation_pt", { length: 200 }),
    definition: text("definition"),
    sentence: varchar("sentence", { length: 240 }),
    savedAt: timestamp("saved_at").defaultNow().notNull(),
    dueAt: timestamp("due_at").defaultNow().notNull(),
    reviews: integer("reviews").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  },
  table => ({
    userWordIdentity: uniqueIndex("user_vocabulary_user_word_idx").on(
      table.userId,
      table.word
    ),
  })
);
export type UserVocabulary = typeof userVocabulary.$inferSelect;

export const courseReviews = pgTable(
  "course_reviews",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id),
    courseId: integer("courseId")
      .notNull()
      .references(() => courses.id),
    rating: integer("rating").notNull(),
    comment: text("comment"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  },
  table => ({
    userCourseIdentity: uniqueIndex("course_reviews_user_course_idx").on(
      table.userId,
      table.courseId
    ),
  })
);
export type CourseReview = typeof courseReviews.$inferSelect;

/**
 * Site Content Blocks (CMS) table - Permite editar textos e informações de qualquer página do site.
 */
export const siteContentBlocks = pgTable("site_content_blocks", {
  id: serial("id").primaryKey(),
  pageKey: varchar("pageKey", { length: 100 }).notNull(), // home, sobre, contato, faq, etc.
  sectionKey: varchar("sectionKey", { length: 100 }).notNull(), // hero_title, about_text, banner, etc.
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  status: varchar("status", { length: 32 }).default("published").notNull(), // published, draft, scheduled
  contentType: varchar("contentType", { length: 32 }).default("text").notNull(), // text, markdown, cta, html
  orderIndex: integer("orderIndex").default(0).notNull(),
  tag: varchar("tag", { length: 64 }).default("Geral").notNull(),
  scheduledPublishAt: timestamp("scheduledPublishAt"),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type SiteContentBlock = typeof siteContentBlocks.$inferSelect;
export type InsertSiteContentBlock = typeof siteContentBlocks.$inferInsert;

/**
 * Site Content Revisions (CMS) table - Armazena histórico de revisões de blocos do CMS para restauração.
 */
export const siteContentRevisions = pgTable("site_content_revisions", {
  id: serial("id").primaryKey(),
  blockId: integer("blockId")
    .notNull()
    .references(() => siteContentBlocks.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  status: varchar("status", { length: 32 }).default("published").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SiteContentRevision = typeof siteContentRevisions.$inferSelect;
export type InsertSiteContentRevision =
  typeof siteContentRevisions.$inferInsert;

/**
 * Gamification User Points & Leaderboard table
 */
export const userGamificationPoints = pgTable(
  "user_gamification_points",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    points: integer("points").default(0).notNull(),
    level: varchar("level", { length: 50 }).default("Explorer (A1)").notNull(),
    streakDays: integer("streakDays").default(0).notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  },
  table => ({
    userGamificationUnique: uniqueIndex("user_gamification_user_idx").on(
      table.userId
    ),
  })
);
export type UserGamificationPoint = typeof userGamificationPoints.$inferSelect;

// A tabela `notifications` acima é a fonte única de verdade para alertas da plataforma.
// A antiga `user_notifications` foi mantida apenas no banco legado por compatibilidade
// até que sua remoção física seja aprovada e executada em uma migração separada.

/**
 * Speaking AI Assistant practice history table
 */
export const speakingAssistantHistory = pgTable("speaking_assistant_history", {
  id: serial("id").primaryKey(),
  userId: integer("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  promptText: text("promptText").notNull(),
  audioUrl: text("audioUrl"),
  aiFeedback: text("aiFeedback").notNull(),
  score: integer("score").default(85).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type SpeakingAssistantHistory =
  typeof speakingAssistantHistory.$inferSelect;

/**
 * Medal/Achievement Catalog table
 */
export const medalsCatalog = pgTable("medals_catalog", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  title: varchar("title", { length: 120 }).notNull(),
  description: text("description").notNull(),
  icon: varchar("icon", { length: 32 }).notNull(), // emoji or icon name
  category: varchar("category", { length: 50 })
    .default("achievement")
    .notNull(), // standard, manual, streak, academic
  requirement: text("requirement").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type MedalCatalog = typeof medalsCatalog.$inferSelect;
export type InsertMedalCatalog = typeof medalsCatalog.$inferInsert;

/**
 * User Earned Medals table (supporting both automatic unlocks and manual grants)
 */
export const userMedals = pgTable("user_medals", {
  id: serial("id").primaryKey(),
  userId: integer("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  medalCode: varchar("medalCode", { length: 64 }).notNull(),
  awardedBy: integer("awardedBy").references(() => users.id), // null if automatic, admin userId if manual
  grantType: varchar("grantType", { length: 32 })
    .default("automatic")
    .notNull(), // automatic, manual
  notes: text("notes"), // optional justification when awarded manually
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type UserMedal = typeof userMedals.$inferSelect;
export type InsertUserMedal = typeof userMedals.$inferInsert;

/**
 * External Classes & Students (SIMAL, Megaworks, UFBA, etc.)
 */
export const externalClasses = pgTable("external_classes", {
  id: serial("id").primaryKey(),
  institution: varchar("institution", { length: 120 }).notNull(), // ex: "SIMAL", "Megaworks", "UFBA"
  className: varchar("className", { length: 180 }).notNull(),
  courseName: varchar("courseName", { length: 180 }).notNull(),
  academicTerm: varchar("academicTerm", { length: 50 }).notNull(), // ex: "2026.1"
  teacherId: integer("teacherId")
    .notNull()
    .references(() => users.id),
  description: text("description"),
  classDays: varchar("class_days", { length: 255 }),
  classTime: varchar("class_time", { length: 100 }),
  workloadHours: integer("workload_hours").default(40),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  durationType: varchar("duration_type", { length: 32 }).default("semester"), // calendar_period, annual, semester, workload, custom
  durationValue: integer("duration_value"),
  durationUnit: varchar("duration_unit", { length: 24 }), // monthly, bimonthly, quarterly, semester, annual, hours, custom
  maxAbsencePercent: integer("max_absence_percent").default(25),
  hasUnits: boolean("has_units").notNull().default(false),
  unitCount: integer("unit_count").default(1),
  gradingScope: varchar("grading_scope", { length: 16 }).notNull().default("course"),
  passingAverage: varchar("passing_average", { length: 8 }).notNull().default("5"),
  unitPassingAverages: text("unit_passing_averages"),
  gradeStatus: varchar("grade_status", { length: 16 }).notNull().default("open"), // open, closed
  gradesClosedAt: timestamp("grades_closed_at"),
  gradesClosedBy: integer("grades_closed_by").references(() => users.id, { onDelete: "set null" }),
  modality: varchar("modality", { length: 32 }).default("Remota"),
  meetingLink: varchar("meeting_link", { length: 500 }),
  classroomLocation: varchar("classroom_location", { length: 255 }),
  level: varchar("level", { length: 50 }).default("Básico (A1-A2)"),
  instructorName: varchar("instructor_name", { length: 180 }),
  monitors: varchar("monitors", { length: 500 }),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type ExternalClass = typeof externalClasses.$inferSelect;
export type InsertExternalClass = typeof externalClasses.$inferInsert;

/**
 * Professores com acesso delegado a uma turma externa. O professor criador
 * continua registrado em externalClasses.teacherId; esta tabela permite que
 * administradores compartilhem a operação da turma com outros professores.
 */
export const externalClassTeacherAssignments = pgTable(
  "external_class_teacher_assignments",
  {
    id: serial("id").primaryKey(),
    externalClassId: integer("externalClassId")
      .notNull()
      .references(() => externalClasses.id, { onDelete: "cascade" }),
    teacherId: integer("teacherId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignedBy: integer("assignedBy").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    externalClassTeacherUnique: uniqueIndex("external_class_teacher_assignments_unique").on(
      table.externalClassId,
      table.teacherId
    ),
  })
);

export type ExternalClassTeacherAssignment = typeof externalClassTeacherAssignments.$inferSelect;
export type InsertExternalClassTeacherAssignment = typeof externalClassTeacherAssignments.$inferInsert;

export const externalStudents = pgTable("external_students", {
  id: serial("id").primaryKey(),
  externalClassId: integer("externalClassId")
    .notNull()
    .references(() => externalClasses.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 180 }).notNull(),
  socialName: varchar("socialName", { length: 160 }),
  cpf: varchar("cpf", { length: 20 }),
  email: varchar("email", { length: 320 }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  phone: varchar("phone", { length: 32 }), // celular
  studentIdNumber: varchar("studentIdNumber", { length: 64 }), // ex: Matrícula institucional
  category: varchar("category", { length: 100 }), // ex: Estudante de pós-graduação
  university: varchar("university", { length: 120 }), // ex: UFBA
  component: varchar("component", { length: 100 }), // ex: Básico
  status: varchar("status", { length: 32 }).notNull().default("active"), // active, inactive, completed
  notes: text("notes"),
  manualAverage: varchar("manual_average", { length: 32 }), // média final ajustada manualmente, na escala de 0 a 10
  manualAverageReason: text("manual_average_reason"), // justificativa obrigatória para o ajuste
  manualAverageUpdatedAt: timestamp("manual_average_updated_at"),
  manualAverageUpdatedBy: integer("manual_average_updated_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  },
  table => ({
    externalStudentsClassEmailUnique: uniqueIndex("external_students_class_email_unique_idx")
      .on(table.externalClassId, sql`lower(${table.email})`)
      .where(sql`${table.email} IS NOT NULL`),
    externalStudentsClassStudentIdUnique: uniqueIndex("external_students_class_student_id_unique_idx")
      .on(table.externalClassId, table.studentIdNumber)
      .where(sql`${table.studentIdNumber} IS NOT NULL`),
  })
);

export type ExternalStudent = typeof externalStudents.$inferSelect;
export type InsertExternalStudent = typeof externalStudents.$inferInsert;

/**
 * Media Assets table - Biblioteca de Mídia para persistência real de arquivos no S3 e banco.
 */
export const mediaAssets = pgTable("media_assets", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  type: varchar("type", { length: 64 }).notNull(), // medal, audio, image, document
  url: text("url").notNull(),
  fileKey: varchar("fileKey", { length: 500 }).notNull(),
  size: varchar("size", { length: 64 }).notNull(),
  tag: varchar("tag", { length: 64 }).default("Geral").notNull(),
  uploaderId: integer("uploaderId").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type MediaAssetRecord = typeof mediaAssets.$inferSelect;
export type InsertMediaAsset = typeof mediaAssets.$inferInsert;

/**
 * External Classes Attendance, Grades & Materials
 */
export const externalClassAttendance = pgTable("external_class_attendance", {
  id: serial("id").primaryKey(),
  externalClassId: integer("externalClassId")
    .notNull()
    .references(() => externalClasses.id, { onDelete: "cascade" }),
  offerId: integer("offerId").references(() => courseOffers.id, { onDelete: "set null" }),
  date: varchar("date", { length: 32 }).notNull(), // ex: "2026-08-17"
  attendanceData: text("attendanceData").notNull(), // JSON string map of studentId -> status ("present", "absent", "late")
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    externalClassAttendanceDateUnique: uniqueIndex("external_class_attendance_class_date_unique_idx").on(
      table.externalClassId,
      table.date
    ),
  })
);

export const externalClassGrades = pgTable("external_class_grades", {
  id: serial("id").primaryKey(),
  externalClassId: integer("externalClassId")
    .notNull()
    .references(() => externalClasses.id, { onDelete: "cascade" }),
  studentId: integer("studentId")
    .notNull()
    .references(() => externalStudents.id, { onDelete: "cascade" }),
  offerId: integer("offerId").references(() => courseOffers.id, { onDelete: "set null" }),
  courseOfferStudentId: integer("courseOfferStudentId").references(() => courseOfferStudents.id, { onDelete: "set null" }),
  assessmentTitle: varchar("assessmentTitle", { length: 180 }).notNull(), // ex: "SIMAL Units 1, 2 & 4"
  assessmentType: varchar("assessmentType", { length: 32 }).notNull().default("custom"), // written, oral, presentation, custom
  assessmentVersion: varchar("assessmentVersion", { length: 16 }), // A, B ou outra versão
  assessmentComponent: varchar("assessmentComponent", { length: 64 }), // grammar, reading, writing, listening, speaking, presentation, total
  score: varchar("score", { length: 32 }).notNull(), // ex: "9.5"
  maxScore: varchar("maxScore", { length: 32 }).notNull().default("10.0"),
  rubricScores: text("rubricScores"), // JSON opcional para critérios de Speaking
  assessmentDate: varchar("assessmentDate", { length: 32 }),
  unitNumber: integer("unit_number"),
  feedback: text("feedback"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export const externalClassMaterials = pgTable("external_class_materials", {
  id: serial("id").primaryKey(),
  externalClassId: integer("externalClassId")
    .notNull()
    .references(() => externalClasses.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 180 }).notNull(),
  fileUrl: text("fileUrl").notNull(),
  description: text("description"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/**
 * Oferta/coorte operacional de um curso interno.
 * Mantém o curso como conteúdo e concentra agenda, regras acadêmicas e ciclo de vida.
 */
export const courseOffers = pgTable(
  "course_offers",
  {
    id: serial("id").primaryKey(),
    courseId: integer("courseId")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    sourceExternalClassId: integer("sourceExternalClassId").references(() => externalClasses.id, { onDelete: "set null" }),
    institution: varchar("institution", { length: 120 }),
    offerName: varchar("offerName", { length: 180 }).notNull(),
    academicTerm: varchar("academicTerm", { length: 50 }).notNull(),
    ownerTeacherId: integer("ownerTeacherId")
      .notNull()
      .references(() => users.id),
    description: text("description"),
    classDays: varchar("class_days", { length: 255 }),
    classTime: varchar("class_time", { length: 100 }),
    workloadHours: integer("workload_hours").default(40),
    startDate: timestamp("start_date"),
    endDate: timestamp("end_date"),
    durationType: varchar("duration_type", { length: 32 }).default("semester"),
    durationValue: integer("duration_value"),
    durationUnit: varchar("duration_unit", { length: 24 }),
    modality: varchar("modality", { length: 32 }).default("Remota"),
    meetingLink: varchar("meeting_link", { length: 500 }),
    classroomLocation: varchar("classroom_location", { length: 255 }),
    maxAbsencePercent: integer("max_absence_percent").default(25),
    hasUnits: boolean("has_units").notNull().default(false),
    unitCount: integer("unit_count").default(1),
    gradingScope: varchar("grading_scope", { length: 16 }).notNull().default("course"),
    gradingPolicy: varchar("grading_policy", { length: 32 }).notNull().default("standard"),
    passingAverage: varchar("passing_average", { length: 8 }).notNull().default("6"),
    unitPassingAverages: text("unit_passing_averages"),
    gradeStatus: varchar("grade_status", { length: 16 }).notNull().default("open"),
    status: varchar("status", { length: 24 }).notNull().default("draft"),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  },
  table => ({
    courseOfferIdentity: uniqueIndex("course_offers_course_term_name_unique").on(
      table.courseId,
      table.academicTerm,
      table.offerName
    ),
  })
);

export type CourseOffer = typeof courseOffers.$inferSelect;
export type InsertCourseOffer = typeof courseOffers.$inferInsert;

export const courseOfferTeacherAssignments = pgTable(
  "course_offer_teacher_assignments",
  {
    id: serial("id").primaryKey(),
    offerId: integer("offerId")
      .notNull()
      .references(() => courseOffers.id, { onDelete: "cascade" }),
    teacherId: integer("teacherId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignedBy: integer("assignedBy").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    courseOfferTeacherUnique: uniqueIndex("course_offer_teacher_assignments_unique").on(
      table.offerId,
      table.teacherId
    ),
  })
);

export type CourseOfferTeacherAssignment = typeof courseOfferTeacherAssignments.$inferSelect;
export type InsertCourseOfferTeacherAssignment = typeof courseOfferTeacherAssignments.$inferInsert;

export const courseOfferStudents = pgTable(
  "course_offer_students",
  {
    id: serial("id").primaryKey(),
    offerId: integer("offerId")
      .notNull()
      .references(() => courseOffers.id, { onDelete: "cascade" }),
    userId: integer("userId").references(() => users.id, { onDelete: "set null" }),
    externalStudentId: integer("externalStudentId").references(() => externalStudents.id, { onDelete: "set null" }),
    name: varchar("name", { length: 180 }).notNull(),
    socialName: varchar("socialName", { length: 160 }),
    email: varchar("email", { length: 320 }),
    studentIdNumber: varchar("studentIdNumber", { length: 64 }),
    status: varchar("status", { length: 32 }).notNull().default("active"),
    notes: text("notes"),
    enrolledAt: timestamp("enrolled_at").defaultNow().notNull(),
    completedAt: timestamp("completed_at"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  },
  table => ({
    courseOfferStudentUserUnique: uniqueIndex("course_offer_students_offer_user_unique").on(
      table.offerId,
      table.userId
    ),
    courseOfferStudentExternalUnique: uniqueIndex("course_offer_students_offer_external_unique").on(
      table.offerId,
      table.externalStudentId
    ),
  })
);

export type CourseOfferStudent = typeof courseOfferStudents.$inferSelect;
export type InsertCourseOfferStudent = typeof courseOfferStudents.$inferInsert;

export const courseOfferAttendance = pgTable(
  "course_offer_attendance",
  {
    id: serial("id").primaryKey(),
    offerId: integer("offerId")
      .notNull()
      .references(() => courseOffers.id, { onDelete: "cascade" }),
    date: varchar("date", { length: 32 }).notNull(),
    attendanceData: text("attendanceData").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  },
  table => ({
    courseOfferAttendanceDateUnique: uniqueIndex("course_offer_attendance_offer_date_unique").on(
      table.offerId,
      table.date
    ),
  })
);

export type CourseOfferAttendance = typeof courseOfferAttendance.$inferSelect;
export type InsertCourseOfferAttendance = typeof courseOfferAttendance.$inferInsert;

export const materialComments = pgTable("material_comments", {
  id: serial("id").primaryKey(),
  materialId: integer("material_id")
    .notNull()
    .references(() => materials.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  parentId: integer("parent_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type MaterialComment = typeof materialComments.$inferSelect;
export type InsertMaterialComment = typeof materialComments.$inferInsert;

export const gradeReviewRequests = pgTable("grade_review_requests", {
  id: serial("id").primaryKey(),
  gradeId: integer("gradeId")
    .notNull()
    .references(() => externalClassGrades.id, { onDelete: "cascade" }),
  userId: integer("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  status: varchar("status", { length: 32 }).notNull().default("pending"), // pending, reviewed, accepted, rejected
  professorResponse: text("professorResponse"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type GradeReviewRequest = typeof gradeReviewRequests.$inferSelect;
export type InsertGradeReviewRequest = typeof gradeReviewRequests.$inferInsert;

/**
 * Fórum acadêmico: tópicos, respostas e curtidas persistidos no banco.
 * Nenhum conteúdo de demonstração deve ser inserido automaticamente.
 */
export const forumPostStatusEnum = pgEnum("forum_post_status", [
  "pending",
  "approved",
  "rejected",
  "resolved",
]);

export const forumPosts = pgTable("forum_posts", {
  id: serial("id").primaryKey(),
  authorId: integer("authorId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 200 }).notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  content: text("content").notNull(),
  audioUrl: varchar("audioUrl", { length: 1000 }),
  status: forumPostStatusEnum("status").notNull().default("pending"),
  moderationNote: text("moderationNote"),
  moderatedBy: integer("moderatedBy").references(() => users.id),
  moderatedAt: timestamp("moderatedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});
export type ForumPost = typeof forumPosts.$inferSelect;
export type InsertForumPost = typeof forumPosts.$inferInsert;

export const forumReplies = pgTable("forum_replies", {
  id: serial("id").primaryKey(),
  postId: integer("postId")
    .notNull()
    .references(() => forumPosts.id, { onDelete: "cascade" }),
  authorId: integer("authorId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  audioUrl: varchar("audioUrl", { length: 1000 }),
  isResolved: boolean("isResolved").notNull().default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});
export type ForumReply = typeof forumReplies.$inferSelect;
export type InsertForumReply = typeof forumReplies.$inferInsert;

export const forumPostLikes = pgTable(
  "forum_post_likes",
  {
    id: serial("id").primaryKey(),
    postId: integer("postId")
      .notNull()
      .references(() => forumPosts.id, { onDelete: "cascade" }),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    postUserIdentity: uniqueIndex("forum_post_likes_post_user_idx").on(
      table.postId,
      table.userId
    ),
  })
);
export type ForumPostLike = typeof forumPostLikes.$inferSelect;
export type InsertForumPostLike = typeof forumPostLikes.$inferInsert;

/**
 * Teacher ZIP Exports table - Histórico de exportações de materiais em ZIP pelo professor
 */
export const teacherZipExports = pgTable("teacher_zip_exports", {
  id: serial("id").primaryKey(),
  userId: integer("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  filename: varchar("filename", { length: 255 }).notNull(),
  materialCount: integer("materialCount").notNull(),
  totalBytes: integer("totalBytes").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type TeacherZipExport = typeof teacherZipExports.$inferSelect;
export type InsertTeacherZipExport = typeof teacherZipExports.$inferInsert;

/**
 * Cupons de desconto administrados pelo painel e sincronizados com Stripe.
 * O código local mantém a auditoria e o estado de ativação; o desconto é validado pelo Stripe no checkout.
 */
export const coupons = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  stripeCouponId: varchar("stripeCouponId", { length: 255 }).notNull().unique(),
  percentOff: varchar("percentOff", { length: 32 }),
  amountOff: varchar("amountOff", { length: 32 }),
  currency: varchar("currency", { length: 3 }).notNull().default("brl"),
  maxRedemptions: integer("maxRedemptions"),
  redeemBy: timestamp("redeemBy"),
  active: boolean("active").notNull().default(true),
  createdBy: integer("createdBy")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type Coupon = typeof coupons.$inferSelect;
export type InsertCoupon = typeof coupons.$inferInsert;

/**
 * Resgate de cupom por usuário (Lote 3 de segurança, migração 0105):
 * trava local do limite de 1 resgate por cupom/usuário. O índice único
 * (couponId, userId) é a fonte de verdade — a contagem de sessões no
 * Stripe (lib/stripe.ts) vira retaguarda para resgates anteriores a esta
 * tabela. A linha é gravada no webhook ANTES do fulfillment, na mesma
 * sessão: reentrega da mesma sessão continua (idempotente), sessão
 * diferente com o mesmo cupom/usuário cai em revisão manual. Reembolso
 * NÃO libera novo resgate (o cupom continua consumido).
 */
export const couponRedemptions = pgTable(
  "coupon_redemptions",
  {
    id: serial("id").primaryKey(),
    couponId: integer("couponId")
      .notNull()
      .references(() => coupons.id),
    userId: integer("userId")
      .notNull()
      .references(() => users.id),
    stripeCouponId: varchar("stripeCouponId", { length: 255 }).notNull(),
    stripeCheckoutSessionId: varchar("stripeCheckoutSessionId", { length: 255 }).notNull().unique(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    couponUserUnique: uniqueIndex("coupon_redemptions_coupon_user_unique_idx").on(
      table.couponId,
      table.userId
    ),
  })
);

export type CouponRedemption = typeof couponRedemptions.$inferSelect;
export type InsertCouponRedemption = typeof couponRedemptions.$inferInsert;

/**
 * Idempotência e fila manual do webhook Stripe (Lote 3, migração 0105).
 * Um registro por evento: `processing` enquanto cumpre, `completed`
 * quando liberou, `manual_review` quando a compra paga não pôde ser
 * cumprida automaticamente (divergência permanente — reentrega não
 * resolve, então o webhook responde 200 e o caso fica visível aqui e na
 * auditoria administrativa) e `failed` em erro transitório (o webhook
 * responde 5xx e o Stripe reentrega). Reentrega de evento `completed` ou
 * `manual_review` é respondida sem reprocessar.
 */
export const stripeWebhookEvents = pgTable("stripe_webhook_events", {
  id: serial("id").primaryKey(),
  eventId: varchar("eventId", { length: 255 }).notNull().unique(),
  eventType: varchar("eventType", { length: 128 }).notNull(),
  stripeCheckoutSessionId: varchar("stripeCheckoutSessionId", { length: 255 }),
  status: varchar("status", { length: 32 }).notNull().default("processing"),
  details: text("details"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type StripeWebhookEvent = typeof stripeWebhookEvents.$inferSelect;
export type InsertStripeWebhookEvent = typeof stripeWebhookEvents.$inferInsert;

/**
 * Concessões manuais de acesso a conteúdos pagos (cursos/materiais) pelo Super Administrador.
 * Garante que o administrador (palafozanderson@gmail.com) possa liberar acesso pago a qualquer conta.
 */
export const manualAccessGrants = pgTable(
  "manual_access_grants",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: integer("courseId").references(() => courses.id, {
      onDelete: "cascade",
    }),
    materialId: integer("materialId").references(() => materials.id, {
      onDelete: "cascade",
    }),
    grantedBy: integer("grantedBy")
      .notNull()
      .references(() => users.id),
    reason: text("reason").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    userCourseUnique: uniqueIndex("manual_access_user_course_idx").on(
      table.userId,
      table.courseId
    ),
    userMaterialUnique: uniqueIndex("manual_access_user_material_idx").on(
      table.userId,
      table.materialId
    ),
  })
);

export type ManualAccessGrant = typeof manualAccessGrants.$inferSelect;
export type InsertManualAccessGrant = typeof manualAccessGrants.$inferInsert;

/**
 * Admin Activity Logs - Rastreamento de ações administrativas (exclusões, restaurações, lote)
 */
export const adminActivityLogs = pgTable("admin_activity_logs", {
  id: serial("id").primaryKey(),
  userId: integer("userId"),
  userEmail: varchar("userEmail", { length: 320 }),
  userName: varchar("userName", { length: 255 }),
  action: varchar("action", { length: 64 }).notNull(), // 'soft_delete', 'restore', 'permanent_delete', 'batch_restore', 'batch_permanent_delete'
  targetType: varchar("targetType", { length: 64 }).notNull().default("course"), // 'course'
  targetIds: text("targetIds").notNull(), // IDs dos cursos afetados separados por vírgula ou JSON
  details: text("details"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AdminActivityLog = typeof adminActivityLogs.$inferSelect;
export type InsertAdminActivityLog = typeof adminActivityLogs.$inferInsert;

/**
 * Certificate Templates table - Modelos de certificados próprios e de terceiros (IsF, PROFICI, SIMAL, etc.)
 */
export const certificateTemplates = pgTable("certificate_templates", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 180 }).notNull(), // ex: "Modelo Oficial Plataforma", "Modelo IsF 2026", "Modelo PROFICI", "Modelo SIMAL"
  category: varchar("category", { length: 50 }).notNull().default("internal"), // "internal" ou "external"
  institution: varchar("institution", { length: 120 }), // ex: "UFBA / IsF", "PROFICI", "SIMAL", "Geral"
  isDefault: boolean("isDefault").notNull().default(false),
  templateUrl: text("templateUrl"), // URL do PDF base ou imagem de fundo do template enviado
  includeSiteBranding: boolean("includeSiteBranding").notNull().default(true), // escolha administrativa: incluir ou não a logo do site
  fieldMappings: text("fieldMappings"), // JSON configurando coordenadas/campos preenchíveis (nome, cpf, curso, carga horária, data, etc.)
  createdBy: integer("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type CertificateTemplate = typeof certificateTemplates.$inferSelect;
export type InsertCertificateTemplate =
  typeof certificateTemplates.$inferInsert;

export const articleCommentReplies = pgTable("article_comment_replies", {
  id: serial("id").primaryKey(),
  commentId: integer("commentId")
    .notNull()
    .references(() => articleComments.id, { onDelete: "cascade" }),
  authorId: integer("authorId")
    .notNull()
    .references(() => users.id),
  message: text("message").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type ArticleCommentReply = typeof articleCommentReplies.$inferSelect;
export type InsertArticleCommentReply = typeof articleCommentReplies.$inferInsert;

/**
 * Contexto explícito de curso/oferta/turma externa (22/12/2026).
 * Tabela separada de propósito: nenhuma consulta existente de
 * courses/course_offers/external_classes passa a depender de coluna nova
 * (migração não aplicada em produção já quebrou materiais salvos).
 * Sem linha aqui, a classificação pelo nome continua como fallback de
 * legado; com linha, renomear não muda preço/regra de cobrança.
 */
export const courseContextAssignments = pgTable(
  "course_context_assignments",
  {
    id: serial("id").primaryKey(),
    entityType: varchar("entity_type", { length: 24 }).notNull(), // course | offer | external_class
    entityId: integer("entity_id").notNull(),
    contextId: varchar("context_id", { length: 40 }).notNull(),
    updatedBy: integer("updated_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  table => ({
    entityUnique: uniqueIndex("course_context_assignments_entity_unique").on(table.entityType, table.entityId),
  })
);

export type CourseContextAssignment = typeof courseContextAssignments.$inferSelect;
export type InsertCourseContextAssignment = typeof courseContextAssignments.$inferInsert;

/**
 * Pagamento manual fora do Stripe (Pix) registrado pelo professor na
 * ficha do aluno: data, valor e contexto. Sem este registro, quem pagou
 * por Pix aparecia como "sem pagamento confirmado" e a pendência acusava
 * atraso. Nunca inventa cobrança: só grava o que o professor confirmar.
 */
export const manualPayments = pgTable(
  "manual_payments",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    courseOfferStudentId: integer("course_offer_student_id").references(() => courseOfferStudents.id, { onDelete: "set null" }),
    externalStudentId: integer("external_student_id").references(() => externalStudents.id, { onDelete: "set null" }),
    courseId: integer("course_id").references(() => courses.id, { onDelete: "set null" }),
    offerId: integer("offer_id").references(() => courseOffers.id, { onDelete: "set null" }),
    externalClassId: integer("external_class_id").references(() => externalClasses.id, { onDelete: "set null" }),
    contextId: varchar("context_id", { length: 40 }).notNull(),
    method: varchar("method", { length: 24 }).notNull().default("pix"),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    paidAt: timestamp("paid_at").notNull(),
    note: text("note"),
    recordedBy: integer("recorded_by").references(() => users.id, { onDelete: "set null" }),
    voidedAt: timestamp("voided_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  table => ({
    userIdx: index("manual_payments_user_idx").on(table.userId),
    offerIdx: index("manual_payments_offer_idx").on(table.offerId),
    courseIdx: index("manual_payments_course_idx").on(table.courseId),
  })
);

export type ManualPayment = typeof manualPayments.$inferSelect;
export type InsertManualPayment = typeof manualPayments.$inferInsert;

/**
 * Lote 5 LGPD (26/12/2026): trilha de pedidos do titular com SLA da
 * política (confirmação em 2 dias úteis, resposta em 15 dias corridos).
 * Tabela separada + garantia idempotente em runtime (lib/lgpd-server.ts),
 * mesmo padrão de teacher_invites, e migração 0105. `userId` vira NULL se a
 * conta for excluída: a trilha sobrevive sem identificar o titular além do
 * resumo do que foi retido e por quê.
 */
export const lgpdRequests = pgTable(
  "lgpd_requests",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    kind: varchar("kind", { length: 32 }).notNull().default("deletion"),
    status: varchar("status", { length: 32 }).notNull().default("received"),
    requestedAt: timestamp("requested_at").defaultNow().notNull(),
    ackDueAt: timestamp("ack_due_at").notNull(),
    dueAt: timestamp("due_at").notNull(),
    acknowledgedAt: timestamp("acknowledged_at"),
    completedAt: timestamp("completed_at"),
    responsibleUserId: integer("responsible_user_id").references(() => users.id, { onDelete: "set null" }),
    retainedSummary: text("retained_summary"),
    resolutionNote: text("resolution_note"),
    overdueAlertedAt: timestamp("overdue_alerted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  table => ({
    lgpdRequestsUserIdx: index("lgpd_requests_user_idx").on(table.userId),
    lgpdRequestsStatusDueIdx: index("lgpd_requests_status_due_idx").on(table.status, table.dueAt),
  })
);
export type LgpdRequest = typeof lgpdRequests.$inferSelect;
export type InsertLgpdRequest = typeof lgpdRequests.$inferInsert;

/**
 * Fila de remoção de objetos do Supabase Storage. Exclusão de titular e
 * retenção registram aqui o que falhou (ou o que ainda falta remover) para
 * o job diário tentar de novo — arquivo órfão não depende de alguém lembrar.
 * Sem dado pessoal além do caminho do objeto.
 */
export const storageDeletionQueue = pgTable(
  "storage_deletion_queue",
  {
    id: serial("id").primaryKey(),
    bucket: varchar("bucket", { length: 64 }).notNull(),
    objectPath: text("object_path").notNull(),
    reason: varchar("reason", { length: 64 }).notNull().default("lgpd"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  table => ({
    storageDeletionUnique: uniqueIndex("storage_deletion_queue_unique").on(table.bucket, table.objectPath),
  })
);
export type StorageDeletionQueueItem = typeof storageDeletionQueue.$inferSelect;

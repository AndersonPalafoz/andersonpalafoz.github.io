-- Fundação cursos Tradicional × Fins Específicos + camadas pedagógicas
-- (23/12/2026). ADITIVA e idempotente, no MESMO banco Neon — nenhum banco
-- novo, nenhum dado apagado, nenhum curso existente reclassificado.
--
-- GATE DE ESTABILIZAÇÃO: aplicada em produção em 23/12/2026, após
-- aprovação de Anderson e registro do ponto de restauração. O código que
-- a acompanha só deve ser publicado depois desta migração, porque as
-- consultas Drizzle passam a selecionar as colunas novas.

-- 1) Eixo de finalidade no curso (nulo = não classificado)
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "purpose" varchar(32);
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "esp_area" varchar(64);
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "target_outcome" text;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "syllabus" jsonb;

DO $$ BEGIN
  ALTER TABLE "courses" ADD CONSTRAINT "courses_purpose_check"
    CHECK ("purpose" IS NULL OR "purpose" IN ('tradicional', 'fins_especificos'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "courses" ADD CONSTRAINT "courses_esp_area_check"
    CHECK (
      ("purpose" = 'fins_especificos' AND "esp_area" IS NOT NULL)
      OR ("purpose" IS DISTINCT FROM 'fins_especificos' AND "esp_area" IS NULL)
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2) Sessão planejada da trilha aula a aula (plano de aula + roteiro)
CREATE TABLE IF NOT EXISTS "course_sessions" (
  "id" serial PRIMARY KEY,
  "courseId" integer NOT NULL REFERENCES "courses"("id") ON DELETE CASCADE,
  "moduleId" integer REFERENCES "modules"("id") ON DELETE SET NULL,
  "lessonId" integer REFERENCES "lessons"("id") ON DELETE SET NULL,
  "order" integer NOT NULL,
  "title" varchar(255) NOT NULL,
  "objective_student" text,
  "objective_teacher" text,
  "content" text,
  "assessment" text,
  "script_steps" jsonb,
  "plan_b" text,
  "duration_minutes" integer,
  "status" varchar(16) NOT NULL DEFAULT 'draft',
  "version" integer NOT NULL DEFAULT 1,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now(),
  "deleted_at" timestamp
);
CREATE UNIQUE INDEX IF NOT EXISTS "course_sessions_course_order_idx"
  ON "course_sessions" ("courseId", "order") WHERE "deleted_at" IS NULL;

-- 3) Material por sessão/fase/audiência (aluno × professor)
ALTER TABLE "materials" ADD COLUMN IF NOT EXISTS "sessionId" integer
  REFERENCES "course_sessions"("id") ON DELETE SET NULL;
ALTER TABLE "materials" ADD COLUMN IF NOT EXISTS "phase" varchar(16);
ALTER TABLE "materials" ADD COLUMN IF NOT EXISTS "audience" varchar(16);
ALTER TABLE "materials" ADD COLUMN IF NOT EXISTS "kind" varchar(32);
ALTER TABLE "materials" ADD COLUMN IF NOT EXISTS "version" integer NOT NULL DEFAULT 1;
ALTER TABLE "materials" ADD COLUMN IF NOT EXISTS "print_in_class" boolean NOT NULL DEFAULT false;
ALTER TABLE "materials" ADD COLUMN IF NOT EXISTS "downloadable" boolean NOT NULL DEFAULT true;
ALTER TABLE "materials" ADD COLUMN IF NOT EXISTS "alt_text" text;

DO $$ BEGIN
  ALTER TABLE "materials" ADD CONSTRAINT "materials_audience_check"
    CHECK ("audience" IS NULL OR "audience" IN ('aluno', 'professor'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Gabarito/rubrica/slides do professor nunca são material do aluno,
-- nem por erro de cadastro.
DO $$ BEGIN
  ALTER TABLE "materials" ADD CONSTRAINT "materials_teacher_kind_check"
    CHECK (
      "kind" IS NULL
      OR "kind" NOT IN ('gabarito', 'rubrica', 'slides_professor')
      OR "audience" = 'professor'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "materials_session_audience_idx"
  ON "materials" ("sessionId", "audience");

-- 4) Atividade ligada à sessão/fase (o buraco principal do plano)
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "sessionId" integer
  REFERENCES "course_sessions"("id") ON DELETE SET NULL;
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "phase" varchar(16);
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "required" boolean NOT NULL DEFAULT true;
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "graded" boolean NOT NULL DEFAULT false;

-- 5) Encontro do calendário aponta para a sessão planejada
ALTER TABLE "class_sessions" ADD COLUMN IF NOT EXISTS "planned_session_id" integer
  REFERENCES "course_sessions"("id") ON DELETE SET NULL;

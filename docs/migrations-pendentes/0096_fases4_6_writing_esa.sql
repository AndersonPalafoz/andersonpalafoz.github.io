-- Fases 4–6 (Writing + ESA) — migração ADITIVA, gate próprio.
-- NÃO aplicar automaticamente: fora do journal do Drizzle de propósito.
-- Ordem do gate: branch Neon → aplicar → conferir → produção → publicar
-- código → reteste logado A14/PC. Rollback é deploy primeiro (código
-- anterior ignora colunas/tabela novas); nada aqui apaga dado.
-- Idempotente: pode rodar de novo sem duplicar.
-- Numeração reconciliada em 24/12/2026: 0094 (fundação de cursos/sessões) e
-- 0095 (userActivityProgress.score nullable) já estão na main e a 0095 já
-- foi aplicada em produção — esta migração de writing/ESA é a 0096, sem
-- relação com a 0095 do score. Não confundir os dois arquivos.

-- 1) Novo tipo de atividade. ALTER TYPE ... ADD VALUE não pode ser usado na
--    mesma transação em que o valor é consumido; rode esta linha primeiro,
--    separada, se o executor envolver o arquivo inteiro numa transação.
ALTER TYPE "activity_type" ADD VALUE IF NOT EXISTS 'writing';

-- 2) ESA + vínculo explícito atividade↔aula/sessão.
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "esaStage" varchar(16);
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "lessonId" integer;

-- Backfill do vínculo legado metadata.lessonId (só onde a aula existe).
UPDATE "activities" AS a
SET "lessonId" = (a."metadata" ->> 'lessonId')::integer
WHERE a."lessonId" IS NULL
  AND a."metadata" ? 'lessonId'
  AND (a."metadata" ->> 'lessonId') ~ '^[0-9]+$'
  AND EXISTS (
    SELECT 1 FROM "lessons" AS l
    WHERE l."id" = (a."metadata" ->> 'lessonId')::integer
  );

-- Backfill da etapa declarada no metadata, quando válida.
UPDATE "activities"
SET "esaStage" = "metadata" ->> 'esaStage'
WHERE "esaStage" IS NULL
  AND ("metadata" ->> 'esaStage') IN ('engage', 'study', 'activate');

CREATE INDEX IF NOT EXISTS "activities_lesson_idx" ON "activities" ("lessonId");
CREATE INDEX IF NOT EXISTS "activities_esa_stage_idx" ON "activities" ("esaStage");

-- 3) ESA na aula/sessão: etapa, reflexão e evidência configurável.
--    evidenceConfig NULL = desligado (concluir/certificado não travam).
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "esaStage" varchar(16);
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "reflectionPrompt" text;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "evidenceConfig" jsonb;

-- 4) Writing: tentativas versionadas + rascunho de autosave (attemptNumber 0).
CREATE TABLE IF NOT EXISTS "writing_attempts" (
  "id" serial PRIMARY KEY,
  "userId" integer NOT NULL,
  "activityId" integer NOT NULL,
  "attemptNumber" integer NOT NULL DEFAULT 0,
  "status" varchar(32) NOT NULL DEFAULT 'draft',
  "bodyText" text NOT NULL DEFAULT '',
  "wordCount" integer NOT NULL DEFAULT 0,
  "teacherFeedback" text,
  "rubric" jsonb,
  "score" integer,
  "submittedAt" timestamp,
  "feedbackAt" timestamp,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "writing_attempt_identity_idx"
  ON "writing_attempts" ("userId", "activityId", "attemptNumber");
CREATE INDEX IF NOT EXISTS "writing_attempts_queue_idx"
  ON "writing_attempts" ("status", "submittedAt");
CREATE INDEX IF NOT EXISTS "writing_attempts_activity_idx"
  ON "writing_attempts" ("activityId");

-- Conferência pós-aplicação (rodar manualmente e guardar o resultado):
-- SELECT column_name FROM information_schema.columns
--  WHERE table_name IN ('activities','lessons','writing_attempts')
--  ORDER BY table_name, column_name;
-- SELECT count(*) FROM activities WHERE "lessonId" IS NOT NULL;

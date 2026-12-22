-- Contexto explícito de curso/oferta/turma externa + pagamento manual (Pix).
-- Só aditivo e idempotente: tabelas novas separadas, nenhuma coluna nova em
-- courses/course_offers/external_classes (consulta antiga não quebra se a
-- migração atrasar). Sem linha em course_context_assignments, a classificação
-- pelo nome continua como fallback de legado revisável no admin/ficha.
CREATE TABLE IF NOT EXISTS "course_context_assignments" (
  "id" serial PRIMARY KEY,
  "entity_type" varchar(24) NOT NULL,
  "entity_id" integer NOT NULL,
  "context_id" varchar(40) NOT NULL,
  "updated_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "course_context_assignments_entity_unique"
  ON "course_context_assignments" ("entity_type", "entity_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "manual_payments" (
  "id" serial PRIMARY KEY,
  "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "course_offer_student_id" integer REFERENCES "course_offer_students"("id") ON DELETE SET NULL,
  "external_student_id" integer REFERENCES "external_students"("id") ON DELETE SET NULL,
  "course_id" integer REFERENCES "courses"("id") ON DELETE SET NULL,
  "offer_id" integer REFERENCES "course_offers"("id") ON DELETE SET NULL,
  "external_class_id" integer REFERENCES "external_classes"("id") ON DELETE SET NULL,
  "context_id" varchar(40) NOT NULL,
  "method" varchar(24) DEFAULT 'pix' NOT NULL,
  "amount" numeric(10, 2) NOT NULL,
  "paid_at" timestamp NOT NULL,
  "note" text,
  "recorded_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "voided_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "manual_payments_user_idx" ON "manual_payments" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "manual_payments_offer_idx" ON "manual_payments" ("offer_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "manual_payments_course_idx" ON "manual_payments" ("course_id");

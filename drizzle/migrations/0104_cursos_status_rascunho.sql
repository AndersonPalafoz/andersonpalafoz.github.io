-- Status de publicação do curso + preço fundadora/turma (decisão de
-- Anderson em 26/12/2026: cursos A1 nascem em rascunho, fora da vitrine,
-- sem venda/matrícula; preços lista/fundadora e turma 4–6 registrados).
-- Aditiva e idempotente. Cursos existentes viram 'published' pelo padrão,
-- preservando o comportamento atual. NÃO aplicar sem restore point/PITR
-- conferido antes.
ALTER TABLE "courses"
  ADD COLUMN IF NOT EXISTS "status" varchar(16) NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS "founder_price" numeric(10,2),
  ADD COLUMN IF NOT EXISTS "billing_period" varchar(16),
  ADD COLUMN IF NOT EXISTS "min_students" integer,
  ADD COLUMN IF NOT EXISTS "max_students" integer;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'courses_status_check') THEN
    ALTER TABLE "courses" ADD CONSTRAINT "courses_status_check"
      CHECK ("status" IN ('draft', 'published', 'archived'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'courses_founder_price_check') THEN
    ALTER TABLE "courses" ADD CONSTRAINT "courses_founder_price_check"
      CHECK ("founder_price" IS NULL OR "founder_price" > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'courses_billing_period_check') THEN
    ALTER TABLE "courses" ADD CONSTRAINT "courses_billing_period_check"
      CHECK ("billing_period" IS NULL OR "billing_period" IN ('month', 'one_time'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'courses_students_range_check') THEN
    ALTER TABLE "courses" ADD CONSTRAINT "courses_students_range_check"
      CHECK (("min_students" IS NULL OR "min_students" > 0)
        AND ("max_students" IS NULL OR "max_students" > 0)
        AND ("min_students" IS NULL OR "max_students" IS NULL OR "min_students" <= "max_students"));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "courses_status_idx" ON "courses" ("status");

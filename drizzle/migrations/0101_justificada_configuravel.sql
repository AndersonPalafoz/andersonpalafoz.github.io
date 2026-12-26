-- Falta justificada configurável por curso/turma (decisão de Anderson em
-- 26/12/2026: "os 2"). Padrão 'absence' preserva a regra vigente desde
-- 22/12/2026 (justificada conta como falta); 'neutral' tira a justificada
-- do denominador, sem punir. Idempotente. NÃO aplicar em produção sem
-- aprovação específica e restore point/PITR conferido antes.
ALTER TABLE "courses"
  ADD COLUMN IF NOT EXISTS "excused_attendance_policy" varchar(16) NOT NULL DEFAULT 'absence';
-- Turma sem escolha própria (NULL) herda a regra do curso; turma externa
-- sem escolha usa o padrão. Escolha explícita da turma sempre manda.
ALTER TABLE "course_offers"
  ADD COLUMN IF NOT EXISTS "excused_attendance_policy" varchar(16);
ALTER TABLE "external_classes"
  ADD COLUMN IF NOT EXISTS "excused_attendance_policy" varchar(16);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'courses_excused_policy_check') THEN
    ALTER TABLE "courses" ADD CONSTRAINT "courses_excused_policy_check"
      CHECK ("excused_attendance_policy" IN ('absence', 'neutral'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'course_offers_excused_policy_check') THEN
    ALTER TABLE "course_offers" ADD CONSTRAINT "course_offers_excused_policy_check"
      CHECK ("excused_attendance_policy" IS NULL OR "excused_attendance_policy" IN ('absence', 'neutral'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'external_classes_excused_policy_check') THEN
    ALTER TABLE "external_classes" ADD CONSTRAINT "external_classes_excused_policy_check"
      CHECK ("excused_attendance_policy" IS NULL OR "excused_attendance_policy" IN ('absence', 'neutral'));
  END IF;
END $$;

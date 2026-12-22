-- Travas de planilhas/registros (22/12/2026): identidade, matrícula e chamada.
-- Cada trava só é criada se os dados atuais permitirem; havendo duplicado ou
-- órfão, a migração avisa (RAISE NOTICE) e segue sem quebrar a produção.
-- A reconciliação dos duplicados é passo separado, com o Anderson conferindo.
-- Idempotente: pode rodar mais de uma vez.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "users"
    WHERE "email" IS NOT NULL AND "deletedAt" IS NULL
    GROUP BY lower("email") HAVING count(*) > 1
  ) THEN
    RAISE NOTICE 'users_email_unique_idx NÃO criado: há e-mails duplicados em contas vivas. Reconciliar antes.';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS "users_email_unique_idx"
      ON "users" (lower("email"))
      WHERE "email" IS NOT NULL AND "deletedAt" IS NULL;
  END IF;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "enrollments" e LEFT JOIN "users" u ON u.id = e."userId" WHERE u.id IS NULL) THEN
    RAISE NOTICE 'enrollments_userId_fk NÃO criada: há matrícula órfã de usuário.';
  ELSIF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'enrollments_userId_users_id_fk') THEN
    ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_userId_users_id_fk"
      FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
  IF EXISTS (SELECT 1 FROM "enrollments" e LEFT JOIN "courses" c ON c.id = e."courseId" WHERE c.id IS NULL) THEN
    RAISE NOTICE 'enrollments_courseId_fk NÃO criada: há matrícula órfã de curso.';
  ELSIF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'enrollments_courseId_courses_id_fk') THEN
    ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_courseId_courses_id_fk"
      FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "external_students"
    WHERE "email" IS NOT NULL
    GROUP BY "externalClassId", lower("email") HAVING count(*) > 1
  ) THEN
    RAISE NOTICE 'external_students_class_email_unique_idx NÃO criado: e-mail duplicado na mesma turma.';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS "external_students_class_email_unique_idx"
      ON "external_students" ("externalClassId", lower("email"))
      WHERE "email" IS NOT NULL;
  END IF;
  IF EXISTS (
    SELECT 1 FROM "external_students"
    WHERE "studentIdNumber" IS NOT NULL
    GROUP BY "externalClassId", "studentIdNumber" HAVING count(*) > 1
  ) THEN
    RAISE NOTICE 'external_students_class_student_id_unique_idx NÃO criado: matrícula duplicada na mesma turma.';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS "external_students_class_student_id_unique_idx"
      ON "external_students" ("externalClassId", "studentIdNumber")
      WHERE "studentIdNumber" IS NOT NULL;
  END IF;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "external_class_attendance"
    GROUP BY "externalClassId", "date" HAVING count(*) > 1
  ) THEN
    RAISE NOTICE 'external_class_attendance_class_date_unique_idx NÃO criado: chamada duplicada turma+data. Mesclar antes.';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS "external_class_attendance_class_date_unique_idx"
      ON "external_class_attendance" ("externalClassId", "date");
  END IF;
END $$;

-- P0 restante de segurança (22/12/2026): superadmin no banco, revogação de
-- certificado e versão de sessão. Só aditivo e idempotente. O runtime repete
-- o mesmo DDL (lib/super-admin-schema.ts, lib/certificate-revocation.ts,
-- lib/session-version.ts) porque migração de arquivo já ficou sem aplicar
-- em produção e quebrou tela (materials.price).
ALTER TYPE "role" ADD VALUE IF NOT EXISTS 'super_admin';
--> statement-breakpoint
UPDATE "users" SET "role" = 'super_admin'
WHERE lower("email") = 'palafozanderson@gmail.com' AND "role" = 'admin';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_security_state" (
  "userId" integer PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "session_version" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "certificate_revocations" (
  "certificate_id" integer PRIMARY KEY REFERENCES "certificates"("id") ON DELETE CASCADE,
  "revoked_at" timestamp DEFAULT now() NOT NULL,
  "revoked_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "reason" text
);

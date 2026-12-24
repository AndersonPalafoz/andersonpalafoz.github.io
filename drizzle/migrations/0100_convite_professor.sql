-- Convite de professor: token hasheado (SHA-256), expira em 7 dias,
-- uso único, revogável; aceite autenticado com o mesmo e-mail concede
-- só o papel professor. O runtime também garante esta tabela de forma
-- idempotente (lib/teacher-invite.ts), então aplicar é registro, não gate.
CREATE TABLE IF NOT EXISTS "teacher_invites" (
  "id" serial PRIMARY KEY,
  "email" varchar(320) NOT NULL,
  "name" varchar(180) NOT NULL,
  "tokenHash" varchar(128) NOT NULL UNIQUE,
  "invitedByEmail" varchar(320) NOT NULL,
  "expiresAt" timestamp NOT NULL,
  "acceptedAt" timestamp,
  "acceptedUserId" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "revokedAt" timestamp,
  "createdAt" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "teacher_invites_email_idx"
  ON "teacher_invites" (lower("email"));

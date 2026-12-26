-- Verificação de e-mail contra pré-sequestro de conta (auditoria de
-- segurança de 26/12/2026, Lote 1). Aditiva e idempotente.
--
-- `email_verified_at` fica em user_security_state (tabela separada, mesmo
-- padrão de session_version: coluna nova em `users` quebraria consultas
-- completas antes da migração). O runtime também garante coluna/tabela de
-- forma idempotente (lib/email-verification.ts), mas a aplicação formal
-- desta migração em produção segue pendente de aprovação específica,
-- com restore point/PITR conferido antes — como as demais.
--
-- Backfill conservador: só contas cujo e-mail já foi provado por outra via
-- nascem verificadas — login Google (Google confirma o e-mail) e contas
-- provisionadas pela equipe (admin-created/external-password, cuja senha
-- temporária foi enviada ao e-mail). Conta de senha autocadastrada
-- (credentials) NÃO é marcada: é exatamente o vetor do pré-sequestro; ela
-- verifica pelo link enviado ao e-mail, pelo reset de senha ou entrando
-- com Google (que invalida a senha pré-criada e derruba sessões).
CREATE TABLE IF NOT EXISTS "user_security_state" (
  "userId" integer PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "session_version" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

ALTER TABLE "user_security_state"
  ADD COLUMN IF NOT EXISTS "email_verified_at" timestamp;

CREATE TABLE IF NOT EXISTS "email_verification_tokens" (
  "id" serial PRIMARY KEY,
  "userId" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "tokenHash" varchar(128) NOT NULL UNIQUE,
  "expiresAt" timestamp NOT NULL,
  "usedAt" timestamp,
  "createdAt" timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "email_verification_tokens_user_idx"
  ON "email_verification_tokens" ("userId");

INSERT INTO "user_security_state" ("userId", "session_version", "email_verified_at", "updated_at")
SELECT "id", 0, now(), now()
FROM "users"
WHERE "deletedAt" IS NULL
  AND "loginMethod" IN ('google', 'admin-created', 'external-password')
ON CONFLICT ("userId") DO UPDATE
  SET "email_verified_at" = COALESCE("user_security_state"."email_verified_at", EXCLUDED."email_verified_at"),
      "updated_at" = now();

-- Lote 5 LGPD/retenção (26/12/2026): trilha de pedidos do titular com SLA
-- e fila de remoção de objetos do Storage. Aditiva e idempotente; o runtime
-- também garante as tabelas (lib/lgpd-server.ts), mesmo padrão de
-- teacher_invites. NÃO aplicar sem restore point/PITR conferido antes.
CREATE TABLE IF NOT EXISTS "lgpd_requests" (
  "id" serial PRIMARY KEY,
  "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "kind" varchar(32) NOT NULL DEFAULT 'deletion',
  "status" varchar(32) NOT NULL DEFAULT 'received',
  "requested_at" timestamp NOT NULL DEFAULT now(),
  "ack_due_at" timestamp NOT NULL,
  "due_at" timestamp NOT NULL,
  "acknowledged_at" timestamp,
  "completed_at" timestamp,
  "responsible_user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "retained_summary" text,
  "resolution_note" text,
  "overdue_alerted_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "lgpd_requests_user_idx" ON "lgpd_requests" ("user_id");
CREATE INDEX IF NOT EXISTS "lgpd_requests_status_due_idx" ON "lgpd_requests" ("status", "due_at");

CREATE TABLE IF NOT EXISTS "storage_deletion_queue" (
  "id" serial PRIMARY KEY,
  "bucket" varchar(64) NOT NULL,
  "object_path" text NOT NULL,
  "reason" varchar(64) NOT NULL DEFAULT 'lgpd',
  "attempts" integer NOT NULL DEFAULT 0,
  "last_error" text,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "storage_deletion_queue_unique"
  ON "storage_deletion_queue" ("bucket", "object_path");

-- Lote 3 de segurança (26/12/2026): checkout, cupons e webhook.
-- SOMENTE ADITIVA e idempotente: nenhuma coluna/tabela existente é
-- alterada ou apagada. O runtime também garante as tabelas novas de
-- forma idempotente (lib/stripe-webhook-state.ts, mesmo padrão de
-- teacher_invites/user_security_state, porque migração de arquivo já
-- ficou sem aplicar em produção); esta migração é o registro versionado
-- e pode rodar antes ou depois do deploy, sem efeito colateral.
-- NÃO aplicar sem restore point/PITR conferido antes (regra do projeto).
--
-- 1) coupon_redemptions: trava local de 1 resgate por cupom/usuário
--    (índice único couponId+userId). Resgates anteriores a esta tabela
--    continuam contados pela retaguarda no Stripe
--    (countUserCouponRedemptions); conferir Customers duplicados por
--    e-mail no painel Stripe antes de considerar o histórico fechado.
-- 2) stripe_webhook_events: idempotência por evento e fila de revisão
--    manual de compra paga não cumprida automaticamente.
-- 3) users.stripeCustomerId: índice único parcial (um Customer estável
--    por usuário), criado só se não houver duplicado em produção.

CREATE TABLE IF NOT EXISTS "coupon_redemptions" (
  "id" serial PRIMARY KEY,
  "couponId" integer NOT NULL REFERENCES "coupons"("id"),
  "userId" integer NOT NULL REFERENCES "users"("id"),
  "stripeCouponId" varchar(255) NOT NULL,
  "stripeCheckoutSessionId" varchar(255) NOT NULL UNIQUE,
  "createdAt" timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "coupon_redemptions_coupon_user_unique_idx"
  ON "coupon_redemptions" ("couponId", "userId");

CREATE TABLE IF NOT EXISTS "stripe_webhook_events" (
  "id" serial PRIMARY KEY,
  "eventId" varchar(255) NOT NULL UNIQUE,
  "eventType" varchar(128) NOT NULL,
  "stripeCheckoutSessionId" varchar(255),
  "status" varchar(32) NOT NULL DEFAULT 'processing',
  "details" text,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "stripe_webhook_events_status_idx"
  ON "stripe_webhook_events" ("status");

CREATE INDEX IF NOT EXISTS "stripe_webhook_events_session_idx"
  ON "stripe_webhook_events" ("stripeCheckoutSessionId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "users"
    WHERE "stripeCustomerId" IS NOT NULL
    GROUP BY "stripeCustomerId"
    HAVING count(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS "users_stripe_customer_unique_idx"
      ON "users" ("stripeCustomerId")
      WHERE "stripeCustomerId" IS NOT NULL;
  ELSE
    RAISE NOTICE 'users_stripe_customer_unique_idx nao criado: ha stripeCustomerId duplicado entre contas; resolver manualmente e rodar de novo.';
  END IF;
END $$;

CREATE TABLE "contact_rate_limits" (
	"key_hash" text PRIMARY KEY NOT NULL,
	"window_started_at" timestamp with time zone NOT NULL,
	"request_count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "articles" ADD COLUMN "deletedAt" timestamp;--> statement-breakpoint
ALTER TABLE "materials" ADD COLUMN "price" numeric(10, 2) DEFAULT '0';--> statement-breakpoint
ALTER TABLE "materials" ADD COLUMN "stripeProductId" varchar(255);--> statement-breakpoint
ALTER TABLE "materials" ADD COLUMN "stripePriceId" varchar(255);--> statement-breakpoint
CREATE INDEX "contact_rate_limits_window_started_at_idx" ON "contact_rate_limits" USING btree ("window_started_at");
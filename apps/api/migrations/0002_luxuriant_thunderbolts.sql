ALTER TABLE "entries" DROP CONSTRAINT "amount_bounds";--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "sms_id" text;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "sms_type" text;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "classification" jsonb;--> statement-breakpoint
ALTER TABLE "rules" ADD COLUMN "origin" text DEFAULT 'MANUAL' NOT NULL;--> statement-breakpoint
ALTER TABLE "rules" ADD COLUMN "use_count" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "sms_per_member" UNIQUE("member_id","sms_id");--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "amount_bounds" CHECK ("entries"."paise" between -5000000000 and 5000000000 and "entries"."paise" <> 0);
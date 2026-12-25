CREATE TABLE "banks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"name" text NOT NULL,
	"suffix" text NOT NULL,
	"balance" bigint,
	"as_of" date,
	CONSTRAINT "banks_member_id_suffix_unique" UNIQUE("member_id","suffix")
);
--> statement-breakpoint
CREATE TABLE "batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"account" text NOT NULL,
	"kind" text NOT NULL,
	"encrypted" text NOT NULL,
	"first" date NOT NULL,
	"last" date NOT NULL,
	"count" integer NOT NULL,
	"checked" boolean NOT NULL,
	"matched" integer,
	"added" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"confirmed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "evidence" (
	"member_id" uuid NOT NULL,
	"batch_id" uuid NOT NULL,
	"entry_id" uuid NOT NULL,
	"fingerprint" text NOT NULL,
	"kind" text NOT NULL,
	CONSTRAINT "evidence_batch_id_entry_id_unique" UNIQUE("batch_id","entry_id")
);
--> statement-breakpoint
CREATE TABLE "links" (
	"member_id" uuid NOT NULL,
	"debit" uuid NOT NULL,
	"credit" uuid PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "milestones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"amount" integer NOT NULL,
	"due" date,
	"frequency" text,
	"reminder" integer DEFAULT 1 NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rules" (
	"member_id" uuid NOT NULL,
	"merchant" text NOT NULL,
	"category" text NOT NULL,
	CONSTRAINT "rules_member_id_merchant_unique" UNIQUE("member_id","merchant")
);
--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "account" text;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "reference" text;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "reset_digest" text;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "reset_expires" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "settings" jsonb DEFAULT '{"language":"en-IN","ai":false,"voice":false,"documents":false}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "banks" ADD CONSTRAINT "banks_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batches" ADD CONSTRAINT "batches_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_batch_id_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "links" ADD CONSTRAINT "links_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "links" ADD CONSTRAINT "links_debit_entries_id_fk" FOREIGN KEY ("debit") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "links" ADD CONSTRAINT "links_credit_entries_id_fk" FOREIGN KEY ("credit") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rules" ADD CONSTRAINT "rules_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "batches_member_id_created_at_index" ON "batches" USING btree ("member_id","created_at");--> statement-breakpoint
CREATE INDEX "evidence_member_id_fingerprint_index" ON "evidence" USING btree ("member_id","fingerprint");--> statement-breakpoint
CREATE INDEX "evidence_entry_id_index" ON "evidence" USING btree ("entry_id");--> statement-breakpoint
CREATE INDEX "links_member_id_debit_index" ON "links" USING btree ("member_id","debit");--> statement-breakpoint
CREATE INDEX "plans_member_id_kind_index" ON "plans" USING btree ("member_id","kind");
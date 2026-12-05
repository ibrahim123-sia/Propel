ALTER TABLE "contacts" ADD COLUMN "followups_opt_out_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "followup_step" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "followup_next_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "followup_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "followup_stopped_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "followup_stop_reason" text;
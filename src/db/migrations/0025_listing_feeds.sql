CREATE TABLE "listing_feed_runs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"feed_id" uuid NOT NULL,
	"dry_run" boolean DEFAULT false NOT NULL,
	"trigger" text DEFAULT 'manual' NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"counts" jsonb,
	"lines" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error" text,
	"duration_ms" integer,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"started_by" uuid
);
--> statement-breakpoint
CREATE TABLE "listing_feeds" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"name" text NOT NULL,
	"adapter" text NOT NULL,
	"format" text DEFAULT 'xml' NOT NULL,
	"source_url" text,
	"item_path" text,
	"mapping" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"schedule" text DEFAULT 'daily' NOT NULL,
	"off_market_missing" boolean DEFAULT true NOT NULL,
	"default_agent_id" uuid,
	"publish_new" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_sync_at" timestamp with time zone,
	"last_status" text
);
--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "feed_id" uuid;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "external_ref" text;--> statement-breakpoint
ALTER TABLE "listing_feed_runs" ADD CONSTRAINT "listing_feed_runs_feed_id_listing_feeds_id_fk" FOREIGN KEY ("feed_id") REFERENCES "public"."listing_feeds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_feeds" ADD CONSTRAINT "listing_feeds_default_agent_id_agents_id_fk" FOREIGN KEY ("default_agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "listing_feed_runs_feed_idx" ON "listing_feed_runs" USING btree ("feed_id","started_at");--> statement-breakpoint
CREATE INDEX "listing_feeds_agency_idx" ON "listing_feeds" USING btree ("agency_id");--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_feed_id_listing_feeds_id_fk" FOREIGN KEY ("feed_id") REFERENCES "public"."listing_feeds"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "properties_feed_ref_unique" ON "properties" USING btree ("agency_id","feed_id","external_ref") WHERE "properties"."feed_id" is not null;
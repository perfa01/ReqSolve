ALTER TABLE "priorities" ADD COLUMN "is_default" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "statuses" ADD COLUMN "is_default" boolean DEFAULT false NOT NULL;
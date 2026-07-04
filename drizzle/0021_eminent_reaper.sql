ALTER TABLE "tickets" ADD COLUMN "type" text DEFAULT 'ticket' NOT NULL;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "request_fields" jsonb DEFAULT '{}'::jsonb NOT NULL;
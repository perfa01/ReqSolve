CREATE TABLE "import_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"created_by" text NOT NULL,
	"status" text DEFAULT 'processing' NOT NULL,
	"stage" text DEFAULT 'extracting' NOT NULL,
	"progress" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"source_attachment_id" text,
	"source_name" text NOT NULL,
	"result" jsonb,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
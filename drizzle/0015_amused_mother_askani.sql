CREATE TABLE "copilot_connections" (
	"user_id" text PRIMARY KEY NOT NULL,
	"account" text,
	"refresh_token" text,
	"access_token" text,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "copilot_connections" ADD CONSTRAINT "copilot_connections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
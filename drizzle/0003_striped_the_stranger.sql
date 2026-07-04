CREATE TYPE "public"."email_account_kind" AS ENUM('imap_smtp', 'gmail_oauth');--> statement-breakpoint
CREATE TABLE "email_accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"address" text NOT NULL,
	"kind" "email_account_kind" DEFAULT 'imap_smtp' NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"department_id" text,
	"default_priority" text DEFAULT 'normal' NOT NULL,
	"imap_host" text,
	"imap_port" integer DEFAULT 993 NOT NULL,
	"imap_secure" boolean DEFAULT true NOT NULL,
	"smtp_host" text,
	"smtp_port" integer DEFAULT 465 NOT NULL,
	"smtp_secure" boolean DEFAULT true NOT NULL,
	"auth_user" text,
	"auth_pass" text,
	"oauth_refresh_token" text,
	"oauth_access_token" text,
	"oauth_expires_at" timestamp with time zone,
	"sync_enabled" boolean DEFAULT true NOT NULL,
	"last_sync_at" timestamp with time zone,
	"last_uid" integer,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "email_accounts" ADD CONSTRAINT "email_accounts_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;
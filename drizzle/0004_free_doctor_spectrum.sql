ALTER TYPE "public"."email_account_kind" ADD VALUE 'gmail_api';--> statement-breakpoint
ALTER TABLE "email_accounts" ADD COLUMN "gmail_history_id" text;
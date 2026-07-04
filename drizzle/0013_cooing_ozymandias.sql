ALTER TABLE "attachments" ADD COLUMN "knowledge_entry_id" text;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "language" text;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "imported_from" text;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "source_attachment_id" text;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "diagram_svg" text;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "image_attachment_ids" jsonb DEFAULT '[]'::jsonb NOT NULL;
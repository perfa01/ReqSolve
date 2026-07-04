ALTER TABLE "attachments" ADD COLUMN "requester_id" text;--> statement-breakpoint
ALTER TABLE "ticket_events" ADD COLUMN "requester_id" text;--> statement-breakpoint
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_requester_id_requesters_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."requesters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_events" ADD CONSTRAINT "ticket_events_requester_id_requesters_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."requesters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attachments_requester_idx" ON "attachments" USING btree ("requester_id");--> statement-breakpoint
CREATE INDEX "events_requester_idx" ON "ticket_events" USING btree ("requester_id");--> statement-breakpoint
-- Backfill: link existing inbound events/attachments to their ticket's current
-- requester, so GDPR erasure/export cover pre-existing data too.
UPDATE "ticket_events" e SET "requester_id" = t."requester_id"
  FROM "tickets" t WHERE e."ticket_id" = t."id" AND e."actor_id" IS NULL AND e."requester_id" IS NULL;
--> statement-breakpoint
UPDATE "attachments" a SET "requester_id" = t."requester_id"
  FROM "tickets" t WHERE a."ticket_id" = t."id" AND a."uploaded_by" IS NULL AND a."requester_id" IS NULL;

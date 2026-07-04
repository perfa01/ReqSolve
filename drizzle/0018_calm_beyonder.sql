ALTER TABLE "tickets" ADD COLUMN "embedding" vector(1024);--> statement-breakpoint
CREATE INDEX "tickets_embedding_idx" ON "tickets" USING hnsw ("embedding" vector_cosine_ops);
-- Log feedback AI Assistant dan analitik kesenjangan knowledge base (tanpa PII).
CREATE TABLE "ai_chat_feedback_logs" (
    "id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "topic_category" "AIKnowledgeCategory",
    "kb_hit_count" INTEGER NOT NULL DEFAULT 0,
    "was_out_of_scope" BOOLEAN NOT NULL DEFAULT false,
    "is_helpful" BOOLEAN,
    "sanitized_query_snippet" VARCHAR(160),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_chat_feedback_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ai_chat_feedback_logs_message_id_key" ON "ai_chat_feedback_logs"("message_id");
CREATE INDEX "ai_chat_feedback_logs_kb_hit_count_created_at_idx" ON "ai_chat_feedback_logs"("kb_hit_count", "created_at");
CREATE INDEX "ai_chat_feedback_logs_is_helpful_created_at_idx" ON "ai_chat_feedback_logs"("is_helpful", "created_at");
CREATE INDEX "ai_chat_feedback_logs_topic_category_created_at_idx" ON "ai_chat_feedback_logs"("topic_category", "created_at");

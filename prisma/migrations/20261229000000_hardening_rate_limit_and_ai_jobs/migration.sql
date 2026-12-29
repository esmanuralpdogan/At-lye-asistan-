-- CreateEnum
CREATE TYPE "AiAnalysisJobStatus" AS ENUM ('IDLE', 'ANALYZING', 'COMPLETED', 'FAILED', 'RATE_LIMITED');

-- AlterTable
ALTER TABLE "faults"
  ADD COLUMN "ai_analysis_status" "AiAnalysisJobStatus" NOT NULL DEFAULT 'IDLE',
  ADD COLUMN "ai_analysis_error" TEXT,
  ADD COLUMN "ai_analysis_updated_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ai_analyses"
  ADD COLUMN "requested_by_id" TEXT,
  ADD COLUMN "from_cache" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ai_quota_usage" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "day_key" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "ai_quota_usage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rate_limits" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "count" INTEGER NOT NULL,
  "last_request" BIGINT NOT NULL,

  CONSTRAINT "rate_limits_pkey" PRIMARY KEY ("id")
);

-- Backfill completed AI analysis status for existing analyzed faults
UPDATE "faults" f
SET "ai_analysis_status" = 'COMPLETED',
    "ai_analysis_updated_at" = a."created_at"
FROM "ai_analyses" a
WHERE a."fault_id" = f."id";

-- CreateIndex
CREATE INDEX "ai_analyses_organization_id_requested_by_id_created_at_idx" ON "ai_analyses"("organization_id", "requested_by_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ai_quota_usage_organization_id_user_id_day_key_key" ON "ai_quota_usage"("organization_id", "user_id", "day_key");

-- CreateIndex
CREATE INDEX "ai_quota_usage_organization_id_day_key_idx" ON "ai_quota_usage"("organization_id", "day_key");

-- CreateIndex
CREATE UNIQUE INDEX "rate_limits_key_key" ON "rate_limits"("key");

-- CreateIndex
CREATE INDEX "rate_limits_last_request_idx" ON "rate_limits"("last_request");

-- AddForeignKey
ALTER TABLE "ai_analyses" ADD CONSTRAINT "ai_analyses_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_quota_usage" ADD CONSTRAINT "ai_quota_usage_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_quota_usage" ADD CONSTRAINT "ai_quota_usage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

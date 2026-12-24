-- CreateEnum
CREATE TYPE "AiFeedbackRating" AS ENUM ('HELPFUL', 'NOT_HELPFUL');

-- AlterEnum
BEGIN;
CREATE TYPE "FaultStatus_new" AS ENUM ('OPEN', 'INVESTIGATING', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
ALTER TABLE "public"."faults" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "faults"
  ALTER COLUMN "status" TYPE "FaultStatus_new"
  USING (
    CASE
      WHEN "status"::text = 'WAITING_PART' THEN 'INVESTIGATING'
      ELSE "status"::text
    END::"FaultStatus_new"
  );
ALTER TYPE "FaultStatus" RENAME TO "FaultStatus_old";
ALTER TYPE "FaultStatus_new" RENAME TO "FaultStatus";
DROP TYPE "public"."FaultStatus_old";
ALTER TABLE "faults" ALTER COLUMN "status" SET DEFAULT 'OPEN';
COMMIT;

-- AlterTable
ALTER TABLE "ai_analyses"
  ADD COLUMN "feedback_at" TIMESTAMP(3),
  ADD COLUMN "feedback_by_id" TEXT,
  ADD COLUMN "feedback_note" TEXT,
  ADD COLUMN "feedback_rating" "AiFeedbackRating";

-- CreateTable
CREATE TABLE "fault_status_history" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "fault_id" TEXT NOT NULL,
    "changed_by_id" TEXT NOT NULL,
    "from_status" "FaultStatus",
    "to_status" "FaultStatus" NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fault_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fault_status_history_organization_id_idx" ON "fault_status_history"("organization_id");

-- CreateIndex
CREATE INDEX "fault_status_history_fault_id_created_at_idx" ON "fault_status_history"("fault_id", "created_at");

-- CreateIndex
CREATE INDEX "fault_status_history_organization_id_fault_id_created_at_idx" ON "fault_status_history"("organization_id", "fault_id", "created_at");

-- CreateIndex
CREATE INDEX "fault_status_history_changed_by_id_idx" ON "fault_status_history"("changed_by_id");

-- CreateIndex
CREATE INDEX "faults_organization_id_assigned_to_id_status_created_at_idx" ON "faults"("organization_id", "assigned_to_id", "status", "created_at");

-- AddForeignKey
ALTER TABLE "fault_status_history" ADD CONSTRAINT "fault_status_history_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fault_status_history" ADD CONSTRAINT "fault_status_history_fault_id_fkey" FOREIGN KEY ("fault_id") REFERENCES "faults"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fault_status_history" ADD CONSTRAINT "fault_status_history_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_analyses" ADD CONSTRAINT "ai_analyses_feedback_by_id_fkey" FOREIGN KEY ("feedback_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

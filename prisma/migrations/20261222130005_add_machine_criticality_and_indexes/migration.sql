-- CreateEnum
CREATE TYPE "MachineCriticality" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- AlterTable
ALTER TABLE "machines" ADD COLUMN     "criticality" "MachineCriticality" NOT NULL DEFAULT 'MEDIUM';

-- CreateIndex
CREATE INDEX "machines_organization_id_archived_at_created_at_idx" ON "machines"("organization_id", "archived_at", "created_at");

-- CreateIndex
CREATE INDEX "machines_organization_id_archived_at_status_idx" ON "machines"("organization_id", "archived_at", "status");

-- CreateIndex
CREATE INDEX "machines_organization_id_archived_at_criticality_idx" ON "machines"("organization_id", "archived_at", "criticality");

-- CreateIndex
CREATE INDEX "machines_organization_id_name_idx" ON "machines"("organization_id", "name");

-- CreateIndex
CREATE INDEX "machines_organization_id_serial_number_idx" ON "machines"("organization_id", "serial_number");

-- CreateIndex
CREATE INDEX "machines_organization_id_location_idx" ON "machines"("organization_id", "location");

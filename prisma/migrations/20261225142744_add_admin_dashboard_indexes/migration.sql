-- CreateIndex
CREATE INDEX "faults_organization_id_started_at_idx" ON "faults"("organization_id", "started_at");

-- CreateIndex
CREATE INDEX "faults_organization_id_status_started_at_idx" ON "faults"("organization_id", "status", "started_at");

-- CreateIndex
CREATE INDEX "faults_organization_id_machine_stopped_started_at_idx" ON "faults"("organization_id", "machine_stopped", "started_at");

-- CreateIndex
CREATE INDEX "faults_organization_id_category_started_at_idx" ON "faults"("organization_id", "category", "started_at");

-- CreateIndex
CREATE INDEX "maintenance_logs_organization_id_performed_at_idx" ON "maintenance_logs"("organization_id", "performed_at");

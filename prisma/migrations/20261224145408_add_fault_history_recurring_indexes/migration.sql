-- CreateIndex
CREATE INDEX "faults_organization_id_machine_id_started_at_idx" ON "faults"("organization_id", "machine_id", "started_at");

-- CreateIndex
CREATE INDEX "faults_organization_id_machine_id_category_started_at_idx" ON "faults"("organization_id", "machine_id", "category", "started_at");

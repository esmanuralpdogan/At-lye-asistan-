-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "dedup_key" TEXT,
ADD COLUMN     "plan_id" TEXT;

-- CreateTable
CREATE TABLE "notification_preferences" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "in_app_maintenance_due" BOOLEAN NOT NULL DEFAULT true,
    "in_app_maintenance_overdue" BOOLEAN NOT NULL DEFAULT true,
    "in_app_fault_alerts" BOOLEAN NOT NULL DEFAULT true,
    "email_enabled" BOOLEAN NOT NULL DEFAULT true,
    "email_maintenance_due" BOOLEAN NOT NULL DEFAULT true,
    "email_maintenance_overdue" BOOLEAN NOT NULL DEFAULT true,
    "reminder_days_before" INTEGER NOT NULL DEFAULT 7,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_reminder_deliveries" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "channel" TEXT NOT NULL,
    "dedup_key" TEXT NOT NULL,
    "delivered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "maintenance_reminder_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_user_id_key" ON "notification_preferences"("user_id");

-- CreateIndex
CREATE INDEX "notification_preferences_organization_id_idx" ON "notification_preferences"("organization_id");

-- CreateIndex
CREATE INDEX "notification_preferences_organization_id_user_id_idx" ON "notification_preferences"("organization_id", "user_id");

-- CreateIndex
CREATE INDEX "maintenance_reminder_deliveries_organization_id_idx" ON "maintenance_reminder_deliveries"("organization_id");

-- CreateIndex
CREATE INDEX "maintenance_reminder_deliveries_plan_id_idx" ON "maintenance_reminder_deliveries"("plan_id");

-- CreateIndex
CREATE INDEX "maintenance_reminder_deliveries_delivered_at_idx" ON "maintenance_reminder_deliveries"("delivered_at");

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_reminder_deliveries_organization_id_user_id_cha_key" ON "maintenance_reminder_deliveries"("organization_id", "user_id", "channel", "dedup_key");

-- CreateIndex
CREATE INDEX "notifications_plan_id_idx" ON "notifications"("plan_id");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_organization_id_user_id_dedup_key_key" ON "notifications"("organization_id", "user_id", "dedup_key");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "maintenance_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_reminder_deliveries" ADD CONSTRAINT "maintenance_reminder_deliveries_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_reminder_deliveries" ADD CONSTRAINT "maintenance_reminder_deliveries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_reminder_deliveries" ADD CONSTRAINT "maintenance_reminder_deliveries_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "maintenance_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

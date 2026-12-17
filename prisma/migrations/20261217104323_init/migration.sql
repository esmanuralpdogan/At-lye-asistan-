-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('OPERATOR', 'TECHNICIAN', 'MANAGER');

-- CreateEnum
CREATE TYPE "MachineStatus" AS ENUM ('ACTIVE', 'FAULTY', 'IN_MAINTENANCE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "FaultCategory" AS ENUM ('MECHANICAL', 'ELECTRICAL', 'HYDRAULIC', 'PNEUMATIC', 'SOFTWARE', 'THERMAL', 'OTHER');

-- CreateEnum
CREATE TYPE "FaultPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "FaultStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING_PART', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'AUDIO');

-- CreateEnum
CREATE TYPE "AiConfidenceLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "MaintenanceType" AS ENUM ('CORRECTIVE', 'PREVENTIVE', 'INSPECTION');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('FAULT_CREATED', 'FAULT_ASSIGNED', 'FAULT_STATUS_CHANGED', 'RECURRING_FAULT', 'MAINTENANCE_DUE', 'MAINTENANCE_OVERDUE');

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sector" TEXT,
    "hourly_downtime_cost" DECIMAL(10,2),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'OPERATOR',
    "phone" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "machines" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "model" TEXT,
    "serial_number" TEXT,
    "location" TEXT,
    "qr_token" TEXT NOT NULL,
    "status" "MachineStatus" NOT NULL DEFAULT 'ACTIVE',
    "hourly_downtime_cost" DECIMAL(10,2),
    "installed_at" TIMESTAMP(3),
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "machines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "faults" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "machine_id" TEXT NOT NULL,
    "reported_by_id" TEXT NOT NULL,
    "assigned_to_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "FaultCategory" NOT NULL DEFAULT 'OTHER',
    "priority" "FaultPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "FaultStatus" NOT NULL DEFAULT 'OPEN',
    "is_recurring" BOOLEAN NOT NULL DEFAULT false,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "downtime_minutes" INTEGER,
    "estimated_cost" DECIMAL(10,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "faults_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fault_media" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "fault_id" TEXT NOT NULL,
    "type" "MediaType" NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "duration_seconds" INTEGER,
    "transcript" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fault_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_analyses" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "fault_id" TEXT NOT NULL,
    "model_name" TEXT NOT NULL,
    "input_hash" TEXT NOT NULL,
    "suggested_category" "FaultCategory" NOT NULL,
    "suggested_priority" "FaultPriority" NOT NULL,
    "confidence_level" "AiConfidenceLevel" NOT NULL,
    "summary" TEXT NOT NULL,
    "probable_causes" JSONB NOT NULL,
    "suggested_steps" JSONB NOT NULL,
    "safety_warnings" JSONB,
    "approved_by_technician" BOOLEAN NOT NULL DEFAULT false,
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_analyses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_logs" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "machine_id" TEXT NOT NULL,
    "fault_id" TEXT,
    "plan_id" TEXT,
    "performed_by_id" TEXT NOT NULL,
    "type" "MaintenanceType" NOT NULL DEFAULT 'CORRECTIVE',
    "summary" TEXT NOT NULL,
    "details" TEXT,
    "replaced_parts" TEXT,
    "duration_minutes" INTEGER NOT NULL,
    "cost" DECIMAL(10,2),
    "performed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_plans" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "machine_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "interval_days" INTEGER NOT NULL,
    "last_completed_at" TIMESTAMP(3),
    "next_due_at" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "machine_id" TEXT,
    "fault_id" TEXT,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE INDEX "organizations_created_at_idx" ON "organizations"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_organization_id_idx" ON "users"("organization_id");

-- CreateIndex
CREATE INDEX "users_organization_id_role_idx" ON "users"("organization_id", "role");

-- CreateIndex
CREATE INDEX "users_organization_id_is_active_idx" ON "users"("organization_id", "is_active");

-- CreateIndex
CREATE INDEX "users_created_at_idx" ON "users"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "machines_qr_token_key" ON "machines"("qr_token");

-- CreateIndex
CREATE INDEX "machines_organization_id_idx" ON "machines"("organization_id");

-- CreateIndex
CREATE INDEX "machines_status_idx" ON "machines"("status");

-- CreateIndex
CREATE INDEX "machines_created_at_idx" ON "machines"("created_at");

-- CreateIndex
CREATE INDEX "machines_organization_id_status_idx" ON "machines"("organization_id", "status");

-- CreateIndex
CREATE INDEX "machines_organization_id_created_at_idx" ON "machines"("organization_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "machines_organization_id_code_key" ON "machines"("organization_id", "code");

-- CreateIndex
CREATE INDEX "faults_organization_id_idx" ON "faults"("organization_id");

-- CreateIndex
CREATE INDEX "faults_machine_id_idx" ON "faults"("machine_id");

-- CreateIndex
CREATE INDEX "faults_status_idx" ON "faults"("status");

-- CreateIndex
CREATE INDEX "faults_created_at_idx" ON "faults"("created_at");

-- CreateIndex
CREATE INDEX "faults_organization_id_status_created_at_idx" ON "faults"("organization_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "faults_organization_id_machine_id_created_at_idx" ON "faults"("organization_id", "machine_id", "created_at");

-- CreateIndex
CREATE INDEX "faults_organization_id_assigned_to_id_status_idx" ON "faults"("organization_id", "assigned_to_id", "status");

-- CreateIndex
CREATE INDEX "faults_organization_id_priority_status_idx" ON "faults"("organization_id", "priority", "status");

-- CreateIndex
CREATE UNIQUE INDEX "fault_media_storage_key_key" ON "fault_media"("storage_key");

-- CreateIndex
CREATE INDEX "fault_media_organization_id_idx" ON "fault_media"("organization_id");

-- CreateIndex
CREATE INDEX "fault_media_fault_id_idx" ON "fault_media"("fault_id");

-- CreateIndex
CREATE INDEX "fault_media_created_at_idx" ON "fault_media"("created_at");

-- CreateIndex
CREATE INDEX "fault_media_organization_id_created_at_idx" ON "fault_media"("organization_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ai_analyses_fault_id_key" ON "ai_analyses"("fault_id");

-- CreateIndex
CREATE INDEX "ai_analyses_organization_id_idx" ON "ai_analyses"("organization_id");

-- CreateIndex
CREATE INDEX "ai_analyses_created_at_idx" ON "ai_analyses"("created_at");

-- CreateIndex
CREATE INDEX "ai_analyses_organization_id_input_hash_idx" ON "ai_analyses"("organization_id", "input_hash");

-- CreateIndex
CREATE INDEX "ai_analyses_organization_id_created_at_idx" ON "ai_analyses"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "maintenance_logs_organization_id_idx" ON "maintenance_logs"("organization_id");

-- CreateIndex
CREATE INDEX "maintenance_logs_machine_id_idx" ON "maintenance_logs"("machine_id");

-- CreateIndex
CREATE INDEX "maintenance_logs_fault_id_idx" ON "maintenance_logs"("fault_id");

-- CreateIndex
CREATE INDEX "maintenance_logs_created_at_idx" ON "maintenance_logs"("created_at");

-- CreateIndex
CREATE INDEX "maintenance_logs_organization_id_machine_id_performed_at_idx" ON "maintenance_logs"("organization_id", "machine_id", "performed_at");

-- CreateIndex
CREATE INDEX "maintenance_logs_organization_id_type_performed_at_idx" ON "maintenance_logs"("organization_id", "type", "performed_at");

-- CreateIndex
CREATE INDEX "maintenance_plans_organization_id_idx" ON "maintenance_plans"("organization_id");

-- CreateIndex
CREATE INDEX "maintenance_plans_machine_id_idx" ON "maintenance_plans"("machine_id");

-- CreateIndex
CREATE INDEX "maintenance_plans_created_at_idx" ON "maintenance_plans"("created_at");

-- CreateIndex
CREATE INDEX "maintenance_plans_organization_id_is_active_next_due_at_idx" ON "maintenance_plans"("organization_id", "is_active", "next_due_at");

-- CreateIndex
CREATE INDEX "notifications_organization_id_idx" ON "notifications"("organization_id");

-- CreateIndex
CREATE INDEX "notifications_machine_id_idx" ON "notifications"("machine_id");

-- CreateIndex
CREATE INDEX "notifications_created_at_idx" ON "notifications"("created_at");

-- CreateIndex
CREATE INDEX "notifications_organization_id_user_id_is_read_created_at_idx" ON "notifications"("organization_id", "user_id", "is_read", "created_at");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "machines" ADD CONSTRAINT "machines_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faults" ADD CONSTRAINT "faults_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faults" ADD CONSTRAINT "faults_machine_id_fkey" FOREIGN KEY ("machine_id") REFERENCES "machines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faults" ADD CONSTRAINT "faults_reported_by_id_fkey" FOREIGN KEY ("reported_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faults" ADD CONSTRAINT "faults_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fault_media" ADD CONSTRAINT "fault_media_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fault_media" ADD CONSTRAINT "fault_media_fault_id_fkey" FOREIGN KEY ("fault_id") REFERENCES "faults"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_analyses" ADD CONSTRAINT "ai_analyses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_analyses" ADD CONSTRAINT "ai_analyses_fault_id_fkey" FOREIGN KEY ("fault_id") REFERENCES "faults"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_analyses" ADD CONSTRAINT "ai_analyses_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_logs" ADD CONSTRAINT "maintenance_logs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_logs" ADD CONSTRAINT "maintenance_logs_machine_id_fkey" FOREIGN KEY ("machine_id") REFERENCES "machines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_logs" ADD CONSTRAINT "maintenance_logs_fault_id_fkey" FOREIGN KEY ("fault_id") REFERENCES "faults"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_logs" ADD CONSTRAINT "maintenance_logs_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "maintenance_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_logs" ADD CONSTRAINT "maintenance_logs_performed_by_id_fkey" FOREIGN KEY ("performed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_plans" ADD CONSTRAINT "maintenance_plans_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_plans" ADD CONSTRAINT "maintenance_plans_machine_id_fkey" FOREIGN KEY ("machine_id") REFERENCES "machines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_machine_id_fkey" FOREIGN KEY ("machine_id") REFERENCES "machines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_fault_id_fkey" FOREIGN KEY ("fault_id") REFERENCES "faults"("id") ON DELETE SET NULL ON UPDATE CASCADE;

"use server";

import { revalidatePath } from "next/cache";
import { MaintenanceType, UserRole } from "@/generated/prisma/enums";
import { addDays } from "@/lib/maintenance-schedule";
import {
  completeMaintenancePlanSchema,
  maintenancePlanFormSchema,
  maintenancePlanIdSchema,
  type CompleteMaintenanceRawValues,
  type MaintenancePlanFormRawValues,
} from "@/lib/validation/maintenance-plans";
import { AuthorizationError } from "@/server/authorization";
import { invalidateAdminDashboardCache } from "@/server/dashboard-cache";
import { db } from "@/server/db";
import { checkPersistentRateLimit } from "@/server/rate-limit";
import { assertRoleWithTenantDb } from "@/server/tenant-db";

export type MaintenancePlanFormActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<keyof MaintenancePlanFormRawValues, string[]>>;
  planId?: string;
};

export type CompleteMaintenanceActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<keyof CompleteMaintenanceRawValues, string[]>>;
};

export type MaintenanceMutationResult = {
  status: "success" | "error";
  message: string;
};

const MAINTENANCE_MANAGER_ROLES = [UserRole.TECHNICIAN, UserRole.ADMIN] as const;

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function revalidateMaintenancePaths(organizationId: string, machineId?: string): void {
  revalidatePath("/panel/bakim");
  revalidatePath("/panel");
  revalidatePath("/panel/bildirimler");
  if (machineId) {
    revalidatePath(`/panel/makineler/${machineId}`);
  }
  invalidateAdminDashboardCache(organizationId, "action");
}

export async function createMaintenancePlanAction(
  _prevState: MaintenancePlanFormActionState,
  formData: FormData
): Promise<MaintenancePlanFormActionState> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(MAINTENANCE_MANAGER_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `maint-plan-write:${session.user.organizationId}:${session.user.id}`,
    { max: 60, windowMs: 15 * 60 * 1000 }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla bakım planı işlemi yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.",
    };
  }

  const rawValues = {
    machineId: getStringField(formData, "machineId"),
    title: getStringField(formData, "title"),
    description: getStringField(formData, "description"),
    intervalDays: getStringField(formData, "intervalDays"),
    lastCompletedAt: getStringField(formData, "lastCompletedAt"),
    nextDueAt: getStringField(formData, "nextDueAt"),
    isActive: formData.get("isActive") !== "false",
  };

  const parsed = maintenancePlanFormSchema.safeParse(rawValues);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formdaki işaretli alanları kontrol edin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;

  try {
    const machine = await tenantDb.machine.findUnique({
      where: { id: data.machineId },
      select: { id: true, archivedAt: true },
    });

    if (!machine || machine.archivedAt !== null) {
      return {
        status: "error",
        message: "Seçilen makine işletmenizde bulunamadı veya arşivlenmiş durumda.",
        fieldErrors: { machineId: ["Aktif bir makine seçin."] },
      };
    }

    const created = await tenantDb.maintenancePlan.create({
      data: {
        organizationId: session.user.organizationId,
        machineId: machine.id,
        title: data.title,
        description: data.description,
        intervalDays: data.intervalDays,
        lastCompletedAt: data.lastCompletedAt,
        nextDueAt: data.nextDueAt,
        isActive: data.isActive,
      },
      select: { id: true },
    });

    revalidateMaintenancePaths(session.user.organizationId, machine.id);
    return {
      status: "success",
      message: "Periyodik bakım planı oluşturuldu.",
      planId: created.id,
    };
  } catch {
    return {
      status: "error",
      message: "Bakım planı kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }
}

export async function updateMaintenancePlanAction(
  planId: string,
  _prevState: MaintenancePlanFormActionState,
  formData: FormData
): Promise<MaintenancePlanFormActionState> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(MAINTENANCE_MANAGER_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın." };
  }

  const parsedId = maintenancePlanIdSchema.safeParse(planId);
  if (!parsedId.success) {
    return { status: "error", message: "Geçersiz bakım planı kimliği." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `maint-plan-write:${session.user.organizationId}:${session.user.id}`,
    { max: 60, windowMs: 15 * 60 * 1000 }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla bakım planı işlemi yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.",
    };
  }

  const rawValues = {
    machineId: getStringField(formData, "machineId"),
    title: getStringField(formData, "title"),
    description: getStringField(formData, "description"),
    intervalDays: getStringField(formData, "intervalDays"),
    lastCompletedAt: getStringField(formData, "lastCompletedAt"),
    nextDueAt: getStringField(formData, "nextDueAt"),
    isActive: formData.get("isActive") !== "false",
  };

  const parsed = maintenancePlanFormSchema.safeParse(rawValues);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formdaki işaretli alanları kontrol edin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;

  try {
    const existing = await tenantDb.maintenancePlan.findUnique({
      where: { id: parsedId.data },
      select: { id: true, machineId: true },
    });

    if (!existing) {
      return { status: "error", message: "Bakım planı işletmenizde bulunamadı." };
    }

    const machine = await tenantDb.machine.findUnique({
      where: { id: data.machineId },
      select: { id: true, archivedAt: true },
    });

    if (!machine || machine.archivedAt !== null) {
      return {
        status: "error",
        message: "Seçilen makine aktif değil veya işletmenizde bulunamadı.",
        fieldErrors: { machineId: ["Aktif bir makine seçin."] },
      };
    }

    await tenantDb.maintenancePlan.update({
      where: { id: existing.id },
      data: {
        machineId: machine.id,
        title: data.title,
        description: data.description,
        intervalDays: data.intervalDays,
        lastCompletedAt: data.lastCompletedAt,
        nextDueAt: data.nextDueAt,
        isActive: data.isActive,
      },
    });

    revalidateMaintenancePaths(session.user.organizationId, existing.machineId);
    if (existing.machineId !== machine.id) {
      revalidateMaintenancePaths(session.user.organizationId, machine.id);
    }

    return {
      status: "success",
      message: "Periyodik bakım planı güncellendi.",
      planId: existing.id,
    };
  } catch {
    return {
      status: "error",
      message: "Bakım planı güncellenirken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }
}

export async function toggleMaintenancePlanActiveAction(
  planId: string,
  nextActive: boolean
): Promise<MaintenanceMutationResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(MAINTENANCE_MANAGER_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı." };
  }

  const parsedId = maintenancePlanIdSchema.safeParse(planId);
  if (!parsedId.success) {
    return { status: "error", message: "Geçersiz bakım planı kimliği." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `maint-plan-write:${session.user.organizationId}:${session.user.id}`,
    { max: 60, windowMs: 15 * 60 * 1000 }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Çok fazla istek yapıldı. Lütfen biraz bekleyip tekrar deneyin.",
    };
  }

  try {
    const existing = await tenantDb.maintenancePlan.findUnique({
      where: { id: parsedId.data },
      select: { id: true, machineId: true },
    });

    if (!existing) {
      return { status: "error", message: "Bakım planı bulunamadı." };
    }

    await tenantDb.maintenancePlan.update({
      where: { id: existing.id },
      data: { isActive: Boolean(nextActive) },
    });

    revalidateMaintenancePaths(session.user.organizationId, existing.machineId);
    return {
      status: "success",
      message: nextActive
        ? "Bakım planı yeniden aktifleştirildi."
        : "Bakım planı pasife alındı. Hatırlatma gönderilmeyecek.",
    };
  } catch {
    return {
      status: "error",
      message: "Plan durumu değiştirilemedi. Lütfen tekrar deneyin.",
    };
  }
}

/**
 * Periyodik bakımı tamamlar:
 * 1) `PREVENTIVE` türünde `MaintenanceLog` kaydı oluşturur,
 * 2) Planın `lastCompletedAt` değerini günceller ve `nextDueAt = performedAt + intervalDays` olarak ilerletir.
 */
export async function completeMaintenancePlanAction(
  _prevState: CompleteMaintenanceActionState,
  formData: FormData
): Promise<CompleteMaintenanceActionState> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(MAINTENANCE_MANAGER_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `maint-plan-complete:${session.user.organizationId}:${session.user.id}`,
    { max: 40, windowMs: 15 * 60 * 1000 }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla bakım tamamlama işlemi yapıldı. Lütfen biraz bekleyin.",
    };
  }

  const rawValues = {
    planId: getStringField(formData, "planId"),
    summary: getStringField(formData, "summary"),
    details: getStringField(formData, "details"),
    replacedParts: getStringField(formData, "replacedParts"),
    durationMinutes: getStringField(formData, "durationMinutes"),
    cost: getStringField(formData, "cost"),
    performedAt: getStringField(formData, "performedAt"),
  };

  const parsed = completeMaintenancePlanSchema.safeParse(rawValues);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen tamamlama formundaki işaretli alanları düzeltin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;

  try {
    const plan = await tenantDb.maintenancePlan.findUnique({
      where: { id: data.planId },
      select: {
        id: true,
        machineId: true,
        intervalDays: true,
        machine: {
          select: { archivedAt: true },
        },
      },
    });

    if (!plan) {
      return { status: "error", message: "Bakım planı işletmenizde bulunamadı." };
    }

    if (plan.machine.archivedAt !== null) {
      return {
        status: "error",
        message: "Arşivlenmiş bir makine için bakım tamamlama kaydı oluşturulamaz.",
      };
    }

    const performedAt = data.performedAt ?? new Date();
    const nextDueAt = addDays(performedAt, plan.intervalDays);

    await db.$transaction(async (tx) => {
      await tx.maintenanceLog.create({
        data: {
          organizationId: session.user.organizationId,
          machineId: plan.machineId,
          planId: plan.id,
          performedById: session.user.id,
          type: MaintenanceType.PREVENTIVE,
          summary: data.summary,
          details: data.details,
          replacedParts: data.replacedParts,
          durationMinutes: data.durationMinutes,
          cost: data.cost,
          performedAt,
        },
      });

      await tx.maintenancePlan.updateMany({
        where: {
          id: plan.id,
          organizationId: session.user.organizationId,
        },
        data: {
          lastCompletedAt: performedAt,
          nextDueAt,
        },
      });
    });

    revalidateMaintenancePaths(session.user.organizationId, plan.machineId);
    return {
      status: "success",
      message: "Bakım tamamlandı, geçmişe eklendi ve sonraki bakım tarihi güncellendi.",
    };
  } catch {
    return {
      status: "error",
      message: "Bakım tamamlanırken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }
}

"use server";

import { revalidatePath } from "next/cache";
import {
  AiFeedbackRating,
  FaultCategory,
  FaultStatus,
  MachineStatus,
  MaintenanceType,
  UserRole,
} from "@/generated/prisma/enums";
import { computeEstimatedDowntimeCost } from "@/lib/cost-calculation";
import {
  AI_FEEDBACK_RATING_LABELS,
  FAULT_CATEGORY_LABELS,
  FAULT_STATUS_LABELS,
} from "@/lib/domain-labels";
import {
  ACTIVE_FAULT_STATUSES,
  calculateDowntimeMinutes,
  canTransitionFaultStatus,
  getTransitionValidationError,
} from "@/lib/fault-workflow";
import { formatDurationMinutesTr } from "@/lib/format";
import {
  aiAnalysisFeedbackSchema,
  assignFaultTechnicianSchema,
  faultResolutionFormSchema,
  updateFaultCategorySchema,
  updateFaultStatusSchema,
  type FaultResolutionFormRawValues,
} from "@/lib/validation/faults";
import {
  serializeAiAnalysis,
  type SerializedAiAnalysis,
} from "@/server/ai-analysis";
import { AuthorizationError } from "@/server/authorization";
import { db } from "@/server/db";
import { invalidateAdminDashboardCache } from "@/server/dashboard-cache";
import {
  notifyFaultAssigned,
  notifyFaultStatusChanged,
} from "@/server/fault-notifications";
import { logger } from "@/server/logger";
import { syncRecurringFaultFlagsForMachineCategory } from "@/server/machine-history";
import { checkPersistentRateLimit } from "@/server/rate-limit";
import { assertRoleWithTenantDb, type TenantDb } from "@/server/tenant-db";

const WORKFLOW_ALLOWED_ROLES: readonly UserRole[] = [
  UserRole.TECHNICIAN,
  UserRole.ADMIN,
];

export type FaultWorkflowMutationResult = {
  status: "success" | "error";
  message: string;
};

export type FaultResolutionActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<keyof FaultResolutionFormRawValues, string[]>>;
  values?: FaultResolutionFormRawValues;
  resolvedDowntimeMinutes?: number | null;
};

export type AiFeedbackMutationResult = {
  status: "success" | "error";
  message: string;
  analysis?: SerializedAiAnalysis;
};

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function extractRawResolutionValues(formData: FormData): FaultResolutionFormRawValues {
  const markAsResolvedRaw = getStringField(formData, "markAsResolved").trim().toLowerCase();
  return {
    summary: getStringField(formData, "summary"),
    details: getStringField(formData, "details"),
    replacedParts: getStringField(formData, "replacedParts"),
    laborMinutes: getStringField(formData, "laborMinutes"),
    resolvedAt: getStringField(formData, "resolvedAt"),
    markAsResolved:
      markAsResolvedRaw === "true" ||
      markAsResolvedRaw === "1" ||
      markAsResolvedRaw === "on",
  };
}

function revalidateFaultWorkflowPaths(params: {
  organizationId: string;
  faultId: string;
  machineId?: string;
  machineQrToken?: string;
}): void {
  revalidatePath("/panel", "layout");
  revalidatePath("/panel");
  revalidatePath("/panel/arizalar");
  revalidatePath(`/panel/arizalar/${params.faultId}`);
  revalidatePath("/panel/islerim");
  revalidatePath("/panel/bildirimler");
  if (params.machineId) {
    revalidatePath("/panel/makineler");
    revalidatePath(`/panel/makineler/${params.machineId}`);
  }
  if (params.machineQrToken) {
    revalidatePath(`/m/${params.machineQrToken}`);
  }
  invalidateAdminDashboardCache(params.organizationId, "action");
}

async function syncMachineStatusAfterFaultTransition(params: {
  tenantDb: TenantDb;
  machineId: string;
  currentMachineStatus: MachineStatus;
  nextFaultStatus: FaultStatus;
  machineStopped: boolean;
}): Promise<void> {
  const { tenantDb, machineId, currentMachineStatus, nextFaultStatus, machineStopped } = params;

  if (nextFaultStatus === FaultStatus.RESOLVED || nextFaultStatus === FaultStatus.CLOSED) {
    if (
      currentMachineStatus === MachineStatus.FAULTY ||
      currentMachineStatus === MachineStatus.IN_MAINTENANCE
    ) {
      const remainingActiveCount = await tenantDb.fault.count({
        where: {
          machineId,
          status: { in: [...ACTIVE_FAULT_STATUSES] },
        },
      });

      if (remainingActiveCount === 0) {
        await tenantDb.machine.update({
          where: { id: machineId },
          data: { status: MachineStatus.ACTIVE },
        });
      }
    }
    return;
  }

  if (
    nextFaultStatus === FaultStatus.IN_PROGRESS &&
    machineStopped &&
    currentMachineStatus === MachineStatus.ACTIVE
  ) {
    await tenantDb.machine.update({
      where: { id: machineId },
      data: { status: MachineStatus.FAULTY },
    });
  }
}

/**
 * Arızayı işletme içindeki aktif bir teknisyene (veya yöneticiye) atar ya da atamayı kaldırır.
 * - Yalnızca TEKNİSYEN ve YÖNETİCİ rolleri çağırabilir.
 * - Atanacak kişinin aynı işletmede, aktif ve yetkili rolde olduğu sunucuda doğrulanır.
 */
export async function assignFaultTechnicianAction(rawInput: {
  faultId: string;
  assigneeId: string | null;
}): Promise<FaultWorkflowMutationResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(WORKFLOW_ALLOWED_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `fault-workflow:${session.user.organizationId}:${session.user.id}`,
    {
      max: 80,
      windowMs: 15 * 60 * 1000,
    }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla işlem yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.",
    };
  }

  const parsed = assignFaultTechnicianSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { status: "error", message: "Geçersiz arıza veya teknisyen bilgisi." };
  }

  const { faultId, assigneeId } = parsed.data;

  try {
    const fault = await tenantDb.fault.findUnique({
      where: { id: faultId },
      select: {
        id: true,
        title: true,
        status: true,
        assignedToId: true,
        machineId: true,
        machine: {
          select: { code: true, name: true, qrToken: true },
        },
      },
    });

    if (!fault) {
      return { status: "error", message: "Arıza kaydı işletmenizde bulunamadı." };
    }

    if (fault.status === FaultStatus.CLOSED) {
      return {
        status: "error",
        message: "Kapatılmış bir arızanın teknisyen ataması değiştirilemez.",
      };
    }

    if (assigneeId === null) {
      if (
        session.user.role !== UserRole.ADMIN &&
        fault.assignedToId !== session.user.id
      ) {
        return {
          status: "error",
          message: "Başka bir teknisyenin atamasını yalnızca yönetici kaldırabilir.",
        };
      }

      if (fault.assignedToId === null) {
        return { status: "success", message: "Arızada zaten teknisyen ataması bulunmuyor." };
      }

      await tenantDb.fault.update({
        where: { id: fault.id },
        data: { assignedToId: null },
      });

      revalidateFaultWorkflowPaths({
        organizationId: session.user.organizationId,
        faultId: fault.id,
        machineId: fault.machineId,
        machineQrToken: fault.machine.qrToken,
      });

      return {
        status: "success",
        message: "Teknisyen ataması kaldırıldı.",
      };
    }

    // Rol bazlı atama kuralı:
    // - ADMIN: herhangi bir aktif teknisyen/yöneticiye atayabilir veya atamayı değiştirebilir.
    // - TECHNICIAN: yalnızca atanmamış işi kendi üzerine alabilir; başkasının işini devralamaz veya başkasına atayamaz.
    if (session.user.role !== UserRole.ADMIN) {
      if (assigneeId !== session.user.id) {
        return {
          status: "error",
          message: "Başka bir teknisyene atama yalnızca yönetici tarafından yapılabilir.",
        };
      }
      if (fault.assignedToId && fault.assignedToId !== session.user.id) {
        return {
          status: "error",
          message: "Bu arıza başka bir teknisyene atanmış durumda. Atama değişikliği için yönetici yetkisi gerekir.",
        };
      }
    }

    const targetUser = await tenantDb.user.findUnique({
      where: { id: assigneeId },
      select: {
        id: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    if (!targetUser || !targetUser.isActive) {
      return {
        status: "error",
        message: "Seçilen kullanıcı işletmenizde aktif olarak bulunamadı.",
      };
    }

    if (
      targetUser.role !== UserRole.TECHNICIAN &&
      targetUser.role !== UserRole.ADMIN
    ) {
      return {
        status: "error",
        message: "Arıza yalnızca teknisyen veya yönetici rolündeki kullanıcılara atanabilir.",
      };
    }

    if (fault.assignedToId === targetUser.id) {
      return {
        status: "success",
        message: `Bu arıza zaten ${targetUser.fullName} üzerine atanmış durumda.`,
      };
    }

    await tenantDb.fault.update({
      where: { id: fault.id },
      data: { assignedToId: targetUser.id },
    });

    await notifyFaultAssigned(tenantDb, {
      organizationId: session.user.organizationId,
      faultId: fault.id,
      machineId: fault.machineId,
      machineCode: fault.machine.code,
      machineName: fault.machine.name,
      faultTitle: fault.title,
      assigneeId: targetUser.id,
      assignedById: session.user.id,
      assignedByName: session.user.fullName,
    });

    revalidateFaultWorkflowPaths({
      organizationId: session.user.organizationId,
      faultId: fault.id,
      machineId: fault.machineId,
      machineQrToken: fault.machine.qrToken,
    });

    const selfAssigned = targetUser.id === session.user.id;
    return {
      status: "success",
      message: selfAssigned
        ? "Arıza üzerinize atandı."
        : `Arıza ${targetUser.fullName} üzerine atandı.`,
    };
  } catch (error) {
    logger.error("faults.assign_failed", { error });
    return {
      status: "error",
      message: "Teknisyen ataması kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }
}

/**
 * Arıza durumunu sunucuda tanımlı geçerli geçiş kurallarına göre günceller ve
 * her değişikliği kullanıcı + zaman bilgisiyle `FaultStatusHistory` tablosuna yazar.
 */
export async function updateFaultStatusAction(rawInput: {
  faultId: string;
  targetStatus: FaultStatus;
  note?: string;
}): Promise<FaultWorkflowMutationResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(WORKFLOW_ALLOWED_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `fault-workflow:${session.user.organizationId}:${session.user.id}`,
    {
      max: 80,
      windowMs: 15 * 60 * 1000,
    }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla durum değişikliği yapıldı. Lütfen biraz bekleyin.",
    };
  }

  const parsed = updateFaultStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return {
      status: "error",
      message: firstIssue ?? "Geçersiz durum güncelleme isteği.",
    };
  }

  const { faultId, targetStatus, note } = parsed.data;
  const organizationId = session.user.organizationId;

  try {
    const [fault, organization] = await Promise.all([
      tenantDb.fault.findUnique({
        where: { id: faultId },
        select: {
          id: true,
          title: true,
          status: true,
          startedAt: true,
          resolvedAt: true,
          closedAt: true,
          downtimeMinutes: true,
          machineStopped: true,
          reportedById: true,
          assignedToId: true,
          machineId: true,
          machine: {
            select: {
              code: true,
              name: true,
              status: true,
              qrToken: true,
              hourlyDowntimeCost: true,
            },
          },
          _count: {
            select: {
              maintenanceLogs: true,
            },
          },
        },
      }),
      tenantDb.organization.findUnique({
        where: { id: organizationId },
        select: { hourlyDowntimeCost: true },
      }),
    ]);

    if (!fault) {
      return { status: "error", message: "Arıza kaydı işletmenizde bulunamadı." };
    }

    if (!canTransitionFaultStatus(fault.status, targetStatus)) {
      return {
        status: "error",
        message: getTransitionValidationError(fault.status, targetStatus),
      };
    }

    if (
      targetStatus === FaultStatus.RESOLVED &&
      fault._count.maintenanceLogs === 0
    ) {
      return {
        status: "error",
        message:
          "Arızayı çözüldü olarak işaretlemek için önce aşağıdan çözüm kaydını (yapılan işlem ve işçilik süresi) doldurun.",
      };
    }

    const now = new Date();
    let resolvedAt = fault.resolvedAt;
    let closedAt = fault.closedAt;
    let downtimeMinutes = fault.downtimeMinutes;
    let estimatedCost: number | null | undefined = undefined;
    let nextAssignedToId = fault.assignedToId;
    let autoAssigned = false;

    if (
      fault.status === FaultStatus.OPEN &&
      targetStatus === FaultStatus.INVESTIGATING &&
      !fault.assignedToId
    ) {
      nextAssignedToId = session.user.id;
      autoAssigned = true;
    }

    if (targetStatus === FaultStatus.RESOLVED) {
      resolvedAt = now;
      downtimeMinutes = calculateDowntimeMinutes(fault.startedAt, resolvedAt);
      estimatedCost = computeEstimatedDowntimeCost({
        machineStopped: fault.machineStopped,
        downtimeMinutes,
        machineHourlyCost: fault.machine.hourlyDowntimeCost,
        orgHourlyCost: organization?.hourlyDowntimeCost,
      });
    } else if (targetStatus === FaultStatus.CLOSED) {
      closedAt = now;
      if (!resolvedAt) {
        resolvedAt = now;
      }
      if (downtimeMinutes === null) {
        downtimeMinutes = calculateDowntimeMinutes(fault.startedAt, resolvedAt);
        estimatedCost = computeEstimatedDowntimeCost({
          machineStopped: fault.machineStopped,
          downtimeMinutes,
          machineHourlyCost: fault.machine.hourlyDowntimeCost,
          orgHourlyCost: organization?.hourlyDowntimeCost,
        });
      }
    } else if (
      fault.status === FaultStatus.RESOLVED &&
      targetStatus === FaultStatus.IN_PROGRESS
    ) {
      resolvedAt = null;
      downtimeMinutes = null;
      estimatedCost = null;
    }

    const transitionResult = await db.$transaction(async (tx) => {
      const updated = await tx.fault.updateMany({
        where: {
          id: fault.id,
          organizationId,
          status: fault.status,
        },
        data: {
          status: targetStatus,
          assignedToId: nextAssignedToId,
          resolvedAt,
          closedAt,
          downtimeMinutes,
          ...(estimatedCost !== undefined ? { estimatedCost } : {}),
        },
      });

      if (updated.count !== 1) {
        return false;
      }

      await tx.faultStatusHistory.create({
        data: {
          organizationId,
          faultId: fault.id,
          changedById: session.user.id,
          fromStatus: fault.status,
          toStatus: targetStatus,
          note,
        },
      });

      return true;
    });

    if (!transitionResult) {
      return {
        status: "error",
        message: "Arıza durumu başka bir kullanıcı tarafından az önce değiştirildi. Sayfayı yenileyip kontrol edin.",
      };
    }

    await syncMachineStatusAfterFaultTransition({
      tenantDb,
      machineId: fault.machineId,
      currentMachineStatus: fault.machine.status,
      nextFaultStatus: targetStatus,
      machineStopped: fault.machineStopped,
    });

    await notifyFaultStatusChanged(tenantDb, {
      organizationId,
      faultId: fault.id,
      machineId: fault.machineId,
      machineCode: fault.machine.code,
      machineName: fault.machine.name,
      faultTitle: fault.title,
      toStatus: targetStatus,
      changedById: session.user.id,
      changedByName: session.user.fullName,
      reportedById: fault.reportedById,
      assignedToId: nextAssignedToId,
    });

    revalidateFaultWorkflowPaths({
      organizationId,
      faultId: fault.id,
      machineId: fault.machineId,
      machineQrToken: fault.machine.qrToken,
    });

    if (targetStatus === FaultStatus.RESOLVED && downtimeMinutes !== null) {
      return {
        status: "success",
        message: `Arıza "Çözüldü" olarak güncellendi. Hesaplanan duruş süresi: ${formatDurationMinutesTr(downtimeMinutes)}.`,
      };
    }

    if (targetStatus === FaultStatus.CLOSED) {
      return {
        status: "success",
        message: "Arıza kapatıldı ve iş akışı tamamlandı.",
      };
    }

    return {
      status: "success",
      message: autoAssigned
        ? `Arıza "${FAULT_STATUS_LABELS[targetStatus]}" durumuna alındı ve üzerinize atandı.`
        : `Arıza durumu "${FAULT_STATUS_LABELS[targetStatus]}" olarak güncellendi.`,
    };
  } catch (error) {
    logger.error("faults.status_update_failed", { error });
    return {
      status: "error",
      message: "Arıza durumu güncellenirken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }
}

/**
 * Teknisyenin çözüm / müdahale kaydını (yapılan işlem, kullanılan parça, işçilik süresi) kaydeder.
 * `markAsResolved` seçiliyse arızayı atomik olarak `ÇÖZÜLDÜ` durumuna geçirir ve
 * başlangıç-bitiş zamanından duruş süresini otomatik hesaplar.
 */
export async function saveFaultResolutionAction(
  rawFaultId: string,
  _prevState: FaultResolutionActionState,
  formData: FormData
): Promise<FaultResolutionActionState> {
  const rawValues = extractRawResolutionValues(formData);

  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(WORKFLOW_ALLOWED_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message, values: rawValues };
    }
    return {
      status: "error",
      message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın.",
      values: rawValues,
    };
  }

  const rateCheck = await checkPersistentRateLimit(
    `fault-resolution:${session.user.organizationId}:${session.user.id}`,
    {
      max: 60,
      windowMs: 15 * 60 * 1000,
    }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla kayıt gönderildi. Lütfen birkaç dakika bekleyin.",
      values: rawValues,
    };
  }

  const parsed = faultResolutionFormSchema.safeParse({
    faultId: rawFaultId,
    summary: rawValues.summary,
    details: rawValues.details,
    replacedParts: rawValues.replacedParts,
    laborMinutes: rawValues.laborMinutes,
    resolvedAt: rawValues.resolvedAt,
    markAsResolved: rawValues.markAsResolved,
  });

  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      message: "Lütfen formdaki işaretli alanları kontrol edin.",
      fieldErrors: {
        summary: flattened.summary,
        details: flattened.details,
        replacedParts: flattened.replacedParts,
        laborMinutes: flattened.laborMinutes,
        resolvedAt: flattened.resolvedAt,
      },
      values: rawValues,
    };
  }

  const data = parsed.data;
  const organizationId = session.user.organizationId;

  try {
    const [fault, organization] = await Promise.all([
      tenantDb.fault.findUnique({
        where: { id: data.faultId },
        select: {
          id: true,
          title: true,
          status: true,
          startedAt: true,
          machineStopped: true,
          reportedById: true,
          assignedToId: true,
          machineId: true,
          machine: {
            select: {
              code: true,
              name: true,
              status: true,
              qrToken: true,
              hourlyDowntimeCost: true,
            },
          },
        },
      }),
      tenantDb.organization.findUnique({
        where: { id: organizationId },
        select: { hourlyDowntimeCost: true },
      }),
    ]);

    if (!fault) {
      return {
        status: "error",
        message: "Arıza kaydı işletmenizde bulunamadı.",
        values: rawValues,
      };
    }

    if (fault.status === FaultStatus.CLOSED) {
      return {
        status: "error",
        message: "Kapatılmış bir arızaya yeni çözüm veya müdahale kaydı eklenemez.",
        values: rawValues,
      };
    }

    if (data.markAsResolved) {
      if (!canTransitionFaultStatus(fault.status, FaultStatus.RESOLVED)) {
        return {
          status: "error",
          message: getTransitionValidationError(fault.status, FaultStatus.RESOLVED),
          values: rawValues,
        };
      }

      const effectiveResolvedAt = data.resolvedAt ?? new Date();
      if (effectiveResolvedAt.getTime() < fault.startedAt.getTime()) {
        return {
          status: "error",
          message: "Çözüm bitiş zamanı, arıza başlangıç zamanından önce olamaz.",
          fieldErrors: {
            resolvedAt: ["Çözüm bitiş zamanı arıza başlangıç zamanından sonra olmalıdır."],
          },
          values: rawValues,
        };
      }

      const downtimeMinutes = calculateDowntimeMinutes(fault.startedAt, effectiveResolvedAt);
      const estimatedCost = computeEstimatedDowntimeCost({
        machineStopped: fault.machineStopped,
        downtimeMinutes,
        machineHourlyCost: fault.machine.hourlyDowntimeCost,
        orgHourlyCost: organization?.hourlyDowntimeCost,
      });

      const resolvedTransitionOk = await db.$transaction(async (tx) => {
        const updated = await tx.fault.updateMany({
          where: {
            id: fault.id,
            organizationId,
            status: fault.status,
          },
          data: {
            status: FaultStatus.RESOLVED,
            assignedToId: fault.assignedToId ?? session.user.id,
            resolvedAt: effectiveResolvedAt,
            downtimeMinutes,
            estimatedCost,
          },
        });

        if (updated.count !== 1) {
          return false;
        }

        await tx.maintenanceLog.create({
          data: {
            organizationId,
            machineId: fault.machineId,
            faultId: fault.id,
            performedById: session.user.id,
            type: MaintenanceType.CORRECTIVE,
            summary: data.summary,
            details: data.details,
            replacedParts: data.replacedParts,
            durationMinutes: data.laborMinutes,
            performedAt: effectiveResolvedAt,
          },
        });

        await tx.faultStatusHistory.create({
          data: {
            organizationId,
            faultId: fault.id,
            changedById: session.user.id,
            fromStatus: fault.status,
            toStatus: FaultStatus.RESOLVED,
            note: data.summary,
          },
        });

        return true;
      });

      if (!resolvedTransitionOk) {
        return {
          status: "error",
          message:
            "Arıza durumu başka bir kullanıcı tarafından az önce güncellendi. Sayfayı yenileyip tekrar deneyin.",
          values: rawValues,
        };
      }

      await syncMachineStatusAfterFaultTransition({
        tenantDb,
        machineId: fault.machineId,
        currentMachineStatus: fault.machine.status,
        nextFaultStatus: FaultStatus.RESOLVED,
        machineStopped: fault.machineStopped,
      });

      await notifyFaultStatusChanged(tenantDb, {
        organizationId,
        faultId: fault.id,
        machineId: fault.machineId,
        machineCode: fault.machine.code,
        machineName: fault.machine.name,
        faultTitle: fault.title,
        toStatus: FaultStatus.RESOLVED,
        changedById: session.user.id,
        changedByName: session.user.fullName,
        reportedById: fault.reportedById,
        assignedToId: fault.assignedToId ?? session.user.id,
      });

      revalidateFaultWorkflowPaths({
        organizationId,
        faultId: fault.id,
        machineId: fault.machineId,
        machineQrToken: fault.machine.qrToken,
      });

      return {
        status: "success",
        message: `Çözüm kaydı eklendi ve arıza "Çözüldü" olarak işaretlendi. Otomatik duruş süresi: ${formatDurationMinutesTr(downtimeMinutes)}.`,
        resolvedDowntimeMinutes: downtimeMinutes,
      };
    }

    // Ara müdahale / kontrol kaydı (durumu değiştirmeden)
    const performedAt = data.resolvedAt ?? new Date();
    if (performedAt.getTime() < fault.startedAt.getTime()) {
      return {
        status: "error",
        message: "İşlem zamanı arıza başlangıç zamanından önce olamaz.",
        fieldErrors: {
          resolvedAt: ["İşlem zamanı arıza başlangıç zamanından sonra olmalıdır."],
        },
        values: rawValues,
      };
    }

    await tenantDb.maintenanceLog.create({
      data: {
        organizationId,
        machineId: fault.machineId,
        faultId: fault.id,
        performedById: session.user.id,
        type:
          fault.status === FaultStatus.INVESTIGATING
            ? MaintenanceType.INSPECTION
            : MaintenanceType.CORRECTIVE,
        summary: data.summary,
        details: data.details,
        replacedParts: data.replacedParts,
        durationMinutes: data.laborMinutes,
        performedAt,
      },
    });

    revalidateFaultWorkflowPaths({
      organizationId,
      faultId: fault.id,
      machineId: fault.machineId,
      machineQrToken: fault.machine.qrToken,
    });

    return {
      status: "success",
      message: "Müdahale kaydı başarıyla eklendi.",
    };
  } catch (error) {
    logger.error("faults.resolution_failed", { error });
    return {
      status: "error",
      message: "Çözüm kaydı kaydedilirken bir hata oluştu. Girdiğiniz bilgiler korundu, lütfen tekrar deneyin.",
      values: rawValues,
    };
  }
}

/**
 * Yapay zekâ arıza önerisine teknisyen / yönetici tarafından "Faydalı" veya "Faydalı Değil"
 * geri bildirimi kaydeder.
 */
export async function submitAiAnalysisFeedbackAction(rawInput: {
  faultId: string;
  rating: AiFeedbackRating;
  note?: string;
}): Promise<AiFeedbackMutationResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(WORKFLOW_ALLOWED_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `ai-feedback:${session.user.organizationId}:${session.user.id}`,
    {
      max: 60,
      windowMs: 15 * 60 * 1000,
    }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla geri bildirim gönderildi. Lütfen biraz bekleyin.",
    };
  }

  const parsed = aiAnalysisFeedbackSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return {
      status: "error",
      message: firstIssue ?? "Geçersiz geri bildirim verisi.",
    };
  }

  const { faultId, rating, note } = parsed.data;

  try {
    const existing = await tenantDb.aiAnalysis.findUnique({
      where: { faultId },
      select: {
        id: true,
        faultId: true,
        suggestedCategory: true,
        fault: {
          select: {
            machineId: true,
            category: true,
            machine: {
              select: { qrToken: true },
            },
          },
        },
      },
    });

    if (!existing) {
      return {
        status: "error",
        message: "Bu arıza için kaydedilmiş bir yapay zekâ analizi bulunamadı.",
      };
    }

    const now = new Date();
    const isHelpful = rating === AiFeedbackRating.HELPFUL;

    const updated = await tenantDb.aiAnalysis.update({
      where: { faultId },
      data: {
        feedbackRating: rating,
        feedbackNote: note,
        feedbackById: session.user.id,
        feedbackAt: now,
        approvedByTechnician: isHelpful,
        approvedById: isHelpful ? session.user.id : null,
        approvedAt: isHelpful ? now : null,
      },
      select: {
        id: true,
        faultId: true,
        modelName: true,
        suggestedCategory: true,
        suggestedPriority: true,
        confidenceLevel: true,
        summary: true,
        probableCauses: true,
        suggestedSteps: true,
        safetyWarnings: true,
        approvedByTechnician: true,
        approvedAt: true,
        feedbackRating: true,
        feedbackNote: true,
        feedbackAt: true,
        createdAt: true,
        approvedBy: {
          select: {
            fullName: true,
          },
        },
        feedbackBy: {
          select: {
            fullName: true,
          },
        },
      },
    });

    // Teknisyen öneriyi onayladığında arıza kategorisi henüz "Diğer" ise önerilen kategoriyi uygula
    // ve 30 günlük tekrar eden arıza kuralını yeniden senkronize et.
    if (
      isHelpful &&
      existing.fault.category === FaultCategory.OTHER &&
      existing.suggestedCategory !== FaultCategory.OTHER
    ) {
      await tenantDb.fault.update({
        where: { id: faultId },
        data: { category: existing.suggestedCategory },
      });
      await Promise.all([
        syncRecurringFaultFlagsForMachineCategory(
          tenantDb,
          existing.fault.machineId,
          FaultCategory.OTHER
        ),
        syncRecurringFaultFlagsForMachineCategory(
          tenantDb,
          existing.fault.machineId,
          existing.suggestedCategory
        ),
      ]);
    }

    revalidateFaultWorkflowPaths({
      organizationId: session.user.organizationId,
      faultId,
      machineId: existing.fault.machineId,
      machineQrToken: existing.fault.machine.qrToken,
    });

    return {
      status: "success",
      message: `Yapay zekâ önerisi "${AI_FEEDBACK_RATING_LABELS[rating]}" olarak değerlendirildi.`,
      analysis: serializeAiAnalysis(updated),
    };
  } catch (error) {
    logger.error("faults.ai_feedback_failed", { error });
    return {
      status: "error",
      message: "Geri bildirim kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }
}

/**
 * Teknisyen veya yöneticinin arıza kategorisini manuel olarak güncellemesini sağlar.
 * Kategori değiştiğinde hem eski hem yeni kategori için 30 günlük tekrar eden arıza
 * bayrakları otomatik senkronize edilir.
 */
export async function updateFaultCategoryAction(rawInput: {
  faultId: string;
  category: FaultCategory;
}): Promise<FaultWorkflowMutationResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(WORKFLOW_ALLOWED_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `fault-workflow:${session.user.organizationId}:${session.user.id}`,
    {
      max: 80,
      windowMs: 15 * 60 * 1000,
    }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla işlem yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.",
    };
  }

  const parsed = updateFaultCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return {
      status: "error",
      message: firstIssue ?? "Geçersiz arıza kategorisi seçimi.",
    };
  }

  const { faultId, category } = parsed.data;

  try {
    const fault = await tenantDb.fault.findUnique({
      where: { id: faultId },
      select: {
        id: true,
        status: true,
        category: true,
        machineId: true,
        machine: {
          select: {
            qrToken: true,
          },
        },
      },
    });

    if (!fault) {
      return { status: "error", message: "Arıza kaydı işletmenizde bulunamadı." };
    }

    if (fault.status === FaultStatus.CLOSED) {
      return {
        status: "error",
        message: "Kapatılmış arızaların kategorisi değiştirilemez.",
      };
    }

    if (fault.category === category) {
      return {
        status: "success",
        message: `Arıza zaten "${FAULT_CATEGORY_LABELS[category]}" kategorisinde.`,
      };
    }

    await tenantDb.fault.update({
      where: { id: fault.id },
      data: { category },
    });

    await Promise.all([
      syncRecurringFaultFlagsForMachineCategory(tenantDb, fault.machineId, fault.category),
      syncRecurringFaultFlagsForMachineCategory(tenantDb, fault.machineId, category),
    ]);

    revalidateFaultWorkflowPaths({
      organizationId: session.user.organizationId,
      faultId: fault.id,
      machineId: fault.machineId,
      machineQrToken: fault.machine.qrToken,
    });

    return {
      status: "success",
      message: `Arıza kategorisi "${FAULT_CATEGORY_LABELS[category]}" olarak güncellendi.`,
    };
  } catch (error) {
    logger.error("faults.category_update_failed", { error });
    return {
      status: "error",
      message: "Arıza kategorisi güncellenirken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }
}

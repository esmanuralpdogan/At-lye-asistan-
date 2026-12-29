import {
  FaultPriority,
  FaultStatus,
  NotificationType,
  UserRole,
} from "@/generated/prisma/enums";
import { FAULT_PRIORITY_LABELS, FAULT_STATUS_LABELS } from "@/lib/domain-labels";
import { logger } from "@/server/logger";
import type { TenantDb } from "@/server/tenant-db";

/**
 * Yeni arıza bildirimi oluşturulduğunda aynı işletmedeki aktif tüm
 * TEKNİSYEN ve YÖNETİCİ kullanıcılarına (bildirimi açan kişi hariç)
 * uygulama içi `FAULT_CREATED` bildirimi oluşturur.
 */
export async function notifyFaultCreated(
  tenantDb: TenantDb,
  params: {
    organizationId: string;
    faultId: string;
    machineId: string;
    machineCode: string;
    machineName: string;
    faultTitle: string;
    priority: FaultPriority;
    machineStopped: boolean;
    reportedById: string;
    reportedByName: string;
  }
): Promise<void> {
  try {
    const recipients = await tenantDb.user.findMany({
      where: {
        isActive: true,
        role: { in: [UserRole.TECHNICIAN, UserRole.ADMIN] },
        id: { not: params.reportedById },
      },
      select: {
        id: true,
        notificationPreference: {
          select: { inAppFaultAlerts: true },
        },
      },
    });

    const eligible = recipients.filter(
      (user) => user.notificationPreference?.inAppFaultAlerts !== false
    );

    if (eligible.length === 0) {
      return;
    }

    const priorityLabel = FAULT_PRIORITY_LABELS[params.priority];
    const stopNotice = params.machineStopped ? " • Makine durdu!" : "";
    const title = `Yeni arıza (${params.machineCode}): ${params.faultTitle}`;
    const message = `${params.reportedByName}, ${params.machineName} (${params.machineCode}) için ${priorityLabel.toLowerCase()} aciliyetli arıza bildirdi.${stopNotice}`;

    await tenantDb.notification.createMany({
      data: eligible.map((user) => ({
        organizationId: params.organizationId,
        userId: user.id,
        machineId: params.machineId,
        faultId: params.faultId,
        type: NotificationType.FAULT_CREATED,
        title: title.slice(0, 180),
        message,
        dedupKey: `fault-created:${params.faultId}`,
      })),
      skipDuplicates: true,
    });
  } catch (error) {
    logger.error("notifications.fault_created_failed", {
      error,
      faultId: params.faultId,
    });
  }
}

/**
 * Bir arıza başka bir teknisyene/yöneticiye atandığında atanan kullanıcıya
 * uygulama içi `FAULT_ASSIGNED` bildirimi oluşturur.
 */
export async function notifyFaultAssigned(
  tenantDb: TenantDb,
  params: {
    organizationId: string;
    faultId: string;
    machineId: string;
    machineCode: string;
    machineName: string;
    faultTitle: string;
    assigneeId: string;
    assignedById: string;
    assignedByName: string;
  }
): Promise<void> {
  if (params.assigneeId === params.assignedById) {
    return;
  }

  try {
    const recipient = await tenantDb.user.findUnique({
      where: { id: params.assigneeId },
      select: {
        id: true,
        isActive: true,
        notificationPreference: {
          select: { inAppFaultAlerts: true },
        },
      },
    });

    if (
      !recipient ||
      !recipient.isActive ||
      recipient.notificationPreference?.inAppFaultAlerts === false
    ) {
      return;
    }

    const title = `Size arıza atandı (${params.machineCode}): ${params.faultTitle}`;
    const message = `${params.assignedByName}, ${params.machineName} (${params.machineCode}) makinesindeki arızayı size atadı.`;

    await tenantDb.notification.create({
      data: {
        organizationId: params.organizationId,
        userId: recipient.id,
        machineId: params.machineId,
        faultId: params.faultId,
        type: NotificationType.FAULT_ASSIGNED,
        title: title.slice(0, 180),
        message,
      },
    });
  } catch (error) {
    logger.error("notifications.fault_assigned_failed", {
      error,
      faultId: params.faultId,
    });
  }
}

/**
 * Arıza durumu güncellendiğinde (özellikle incelemeye alındığında, çözüldüğünde
 * veya kapandığında) bildirimi açan operatöre ve varsa farklı bir atanmış
 * teknisyene uygulama içi `FAULT_STATUS_CHANGED` bildirimi oluşturur.
 */
export async function notifyFaultStatusChanged(
  tenantDb: TenantDb,
  params: {
    organizationId: string;
    faultId: string;
    machineId: string;
    machineCode: string;
    machineName: string;
    faultTitle: string;
    toStatus: FaultStatus;
    changedById: string;
    changedByName: string;
    reportedById: string;
    assignedToId: string | null;
  }
): Promise<void> {
  const candidateIds = new Set<string>();
  if (params.reportedById && params.reportedById !== params.changedById) {
    candidateIds.add(params.reportedById);
  }
  if (params.assignedToId && params.assignedToId !== params.changedById) {
    candidateIds.add(params.assignedToId);
  }

  if (candidateIds.size === 0) {
    return;
  }

  try {
    const recipients = await tenantDb.user.findMany({
      where: {
        id: { in: [...candidateIds] },
        isActive: true,
      },
      select: {
        id: true,
        notificationPreference: {
          select: { inAppFaultAlerts: true },
        },
      },
    });

    const eligible = recipients.filter(
      (user) => user.notificationPreference?.inAppFaultAlerts !== false
    );

    if (eligible.length === 0) {
      return;
    }

    const statusLabel = FAULT_STATUS_LABELS[params.toStatus];
    const title = `Arıza durumu "${statusLabel}" (${params.machineCode})`;
    const message = `${params.changedByName}, ${params.machineName} (${params.machineCode}) için "${params.faultTitle}" arızasını "${statusLabel}" durumuna güncelledi.`;

    await tenantDb.notification.createMany({
      data: eligible.map((user) => ({
        organizationId: params.organizationId,
        userId: user.id,
        machineId: params.machineId,
        faultId: params.faultId,
        type: NotificationType.FAULT_STATUS_CHANGED,
        title: title.slice(0, 180),
        message,
      })),
    });
  } catch (error) {
    logger.error("notifications.fault_status_changed_failed", {
      error,
      faultId: params.faultId,
    });
  }
}

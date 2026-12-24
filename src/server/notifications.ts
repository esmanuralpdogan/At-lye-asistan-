import type { Prisma } from "@/generated/prisma/client";
import { NotificationType, UserRole } from "@/generated/prisma/enums";
import { DEFAULT_UPCOMING_THRESHOLD_DAYS } from "@/lib/maintenance-schedule";
import type {
  NotificationListQuery,
  NotificationPreferencesInput,
} from "@/lib/validation/notifications";
import type { TenantDb } from "@/server/tenant-db";

export type SerializedNotification = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  machineId: string | null;
  machineCode: string | null;
  machineName: string | null;
  faultId: string | null;
  planId: string | null;
  targetHref: string;
};

export type NotificationBellData = {
  unreadCount: number;
  items: SerializedNotification[];
};

export type NotificationPageResult = {
  items: SerializedNotification[];
  totalCount: number;
  unreadCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

const MAINTENANCE_NOTIFICATION_TYPES: NotificationType[] = [
  NotificationType.MAINTENANCE_DUE,
  NotificationType.MAINTENANCE_OVERDUE,
];

const FAULT_NOTIFICATION_TYPES: NotificationType[] = [
  NotificationType.FAULT_CREATED,
  NotificationType.FAULT_ASSIGNED,
  NotificationType.FAULT_STATUS_CHANGED,
  NotificationType.RECURRING_FAULT,
];

/**
 * Bir bildirime dokunulduğunda gidilecek hedef yolu tek merkezde belirler.
 * Bakım bildirimleri tek dokunuşla ilgili makine kartındaki periyodik bakım bölümüne götürür.
 */
export function resolveNotificationTargetHref(notification: {
  type: NotificationType;
  machineId: string | null;
  faultId: string | null;
}): string {
  if (
    notification.type === NotificationType.MAINTENANCE_DUE ||
    notification.type === NotificationType.MAINTENANCE_OVERDUE
  ) {
    if (notification.machineId) {
      return `/panel/makineler/${notification.machineId}#periyodik-bakim`;
    }
    return "/panel/bakim";
  }

  if (notification.faultId) {
    return `/panel/arizalar/${notification.faultId}`;
  }

  if (notification.machineId) {
    return `/panel/makineler/${notification.machineId}`;
  }

  return "/panel/bildirimler";
}

/**
 * Kullanıcının henüz özel tercih kaydetmediği durumda rolüne uygun varsayılan
 * bildirim tercihlerini üretir (operatörler için bakım gürültüsünü önler).
 */
export function getDefaultNotificationPreferencesForRole(
  role: UserRole
): NotificationPreferencesInput {
  const isMaintenanceStaff = role === UserRole.ADMIN || role === UserRole.TECHNICIAN;
  return {
    inAppMaintenanceDue: isMaintenanceStaff,
    inAppMaintenanceOverdue: isMaintenanceStaff,
    inAppFaultAlerts: true,
    emailEnabled: isMaintenanceStaff,
    emailMaintenanceDue: isMaintenanceStaff,
    emailMaintenanceOverdue: isMaintenanceStaff,
    reminderDaysBefore: DEFAULT_UPCOMING_THRESHOLD_DAYS,
  };
}

function serializeNotification(row: {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
  machineId: string | null;
  faultId: string | null;
  planId: string | null;
  machine: { code: string; name: string } | null;
}): SerializedNotification {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    isRead: row.isRead,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    machineId: row.machineId,
    machineCode: row.machine?.code ?? null,
    machineName: row.machine?.name ?? null,
    faultId: row.faultId,
    planId: row.planId,
    targetHref: resolveNotificationTargetHref({
      type: row.type,
      machineId: row.machineId,
      faultId: row.faultId,
    }),
  };
}

/**
 * Uygulama içi bildirim zili için okunmamış sayı ve son bildirimleri çeker.
 */
export async function getNotificationBellData(
  tenantDb: TenantDb,
  userId: string,
  limit = 10
): Promise<NotificationBellData> {
  const safeLimit = Math.min(Math.max(1, limit), 25);

  const [unreadCount, rows] = await Promise.all([
    tenantDb.notification.count({
      where: {
        userId,
        isRead: false,
      },
    }),
    tenantDb.notification.findMany({
      where: { userId },
      orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
      take: safeLimit,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        isRead: true,
        readAt: true,
        createdAt: true,
        machineId: true,
        faultId: true,
        planId: true,
        machine: {
          select: {
            code: true,
            name: true,
          },
        },
      },
    }),
  ]);

  return {
    unreadCount,
    items: rows.map(serializeNotification),
  };
}

/**
 * Bildirim merkezi sayfası için sayfalanmış ve filtrelenmiş kullanıcı bildirimleri.
 */
export async function listUserNotifications(
  tenantDb: TenantDb,
  userId: string,
  query: NotificationListQuery
): Promise<NotificationPageResult> {
  const where: Prisma.NotificationWhereInput = { userId };

  if (query.durum === "unread") {
    where.isRead = false;
  }

  if (query.kategori === "maintenance") {
    where.type = { in: MAINTENANCE_NOTIFICATION_TYPES };
  } else if (query.kategori === "fault") {
    where.type = { in: FAULT_NOTIFICATION_TYPES };
  }

  const pageSize = query.limit;
  const skip = (query.sayfa - 1) * pageSize;

  const [totalCount, unreadCount, rows] = await Promise.all([
    tenantDb.notification.count({ where }),
    tenantDb.notification.count({ where: { userId, isRead: false } }),
    tenantDb.notification.findMany({
      where,
      orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
      skip,
      take: pageSize,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        isRead: true,
        readAt: true,
        createdAt: true,
        machineId: true,
        faultId: true,
        planId: true,
        machine: {
          select: {
            code: true,
            name: true,
          },
        },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return {
    items: rows.map(serializeNotification),
    totalCount,
    unreadCount,
    page: Math.min(query.sayfa, totalPages),
    pageSize,
    totalPages,
  };
}

/**
 * Kullanıcının geçerli bildirim tercihlerini döndürür (kayıt yoksa rol bazlı varsayılan).
 */
export async function getEffectiveNotificationPreferences(
  tenantDb: TenantDb,
  userId: string,
  role: UserRole
): Promise<NotificationPreferencesInput> {
  const existing = await tenantDb.notificationPreference.findUnique({
    where: { userId },
    select: {
      inAppMaintenanceDue: true,
      inAppMaintenanceOverdue: true,
      inAppFaultAlerts: true,
      emailEnabled: true,
      emailMaintenanceDue: true,
      emailMaintenanceOverdue: true,
      reminderDaysBefore: true,
    },
  });

  if (!existing) {
    return getDefaultNotificationPreferencesForRole(role);
  }

  return existing;
}

"use server";

import { revalidatePath } from "next/cache";
import { UserRole } from "@/generated/prisma/enums";
import {
  notificationIdSchema,
  notificationPreferencesSchema,
  type NotificationPreferencesInput,
} from "@/lib/validation/notifications";
import { AuthorizationError } from "@/server/authorization";
import { checkPersistentRateLimit } from "@/server/rate-limit";
import { assertRoleWithTenantDb } from "@/server/tenant-db";

export type NotificationActionResult = {
  status: "success" | "error";
  message: string;
  unreadCount?: number;
};

const ALL_ROLES = [UserRole.OPERATOR, UserRole.TECHNICIAN, UserRole.ADMIN] as const;

function revalidateNotificationViews(): void {
  revalidatePath("/panel", "layout");
  revalidatePath("/panel/bildirimler");
  revalidatePath("/panel/bakim");
}

export async function markNotificationReadAction(
  notificationId: string
): Promise<NotificationActionResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(ALL_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `notif-read-one:${session.user.organizationId}:${session.user.id}`,
    { max: 120, windowMs: 15 * 60 * 1000 }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla bildirim işlemi yapıldı. Lütfen biraz bekleyin.",
    };
  }

  const parsedId = notificationIdSchema.safeParse(notificationId);
  if (!parsedId.success) {
    return { status: "error", message: "Geçersiz bildirim kimliği." };
  }

  try {
    const now = new Date();
    await tenantDb.notification.updateMany({
      where: {
        id: parsedId.data,
        userId: session.user.id,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: now,
      },
    });

    const unreadCount = await tenantDb.notification.count({
      where: { userId: session.user.id, isRead: false },
    });

    revalidateNotificationViews();
    return {
      status: "success",
      message: "Bildirim okundu olarak işaretlendi.",
      unreadCount,
    };
  } catch {
    return {
      status: "error",
      message: "Bildirim güncellenemedi. Lütfen tekrar deneyin.",
    };
  }
}

export async function markAllNotificationsReadAction(): Promise<NotificationActionResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(ALL_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `notif-read-all:${session.user.organizationId}:${session.user.id}`,
    { max: 30, windowMs: 15 * 60 * 1000 }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla işlem yapıldı. Lütfen biraz bekleyin.",
    };
  }

  try {
    const now = new Date();
    await tenantDb.notification.updateMany({
      where: {
        userId: session.user.id,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: now,
      },
    });

    revalidateNotificationViews();
    return {
      status: "success",
      message: "Tüm bildirimler okundu olarak işaretlendi.",
      unreadCount: 0,
    };
  } catch {
    return {
      status: "error",
      message: "Bildirimler güncellenemedi. Lütfen tekrar deneyin.",
    };
  }
}

export async function updateNotificationPreferencesAction(
  input: NotificationPreferencesInput
): Promise<NotificationActionResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(ALL_ROLES));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `notif-pref:${session.user.organizationId}:${session.user.id}`,
    { max: 30, windowMs: 15 * 60 * 1000 }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Tercihlerinizi çok sık güncellediniz. Lütfen biraz bekleyip tekrar deneyin.",
    };
  }

  const parsed = notificationPreferencesSchema.safeParse(input);
  if (!parsed.success) {
    const firstError =
      parsed.error.issues[0]?.message ?? "Bildirim tercihleri geçersiz.";
    return { status: "error", message: firstError };
  }

  const data = parsed.data;

  try {
    await tenantDb.notificationPreference.upsert({
      where: { userId: session.user.id },
      create: {
        organizationId: session.user.organizationId,
        userId: session.user.id,
        inAppMaintenanceDue: data.inAppMaintenanceDue,
        inAppMaintenanceOverdue: data.inAppMaintenanceOverdue,
        inAppFaultAlerts: data.inAppFaultAlerts,
        emailEnabled: data.emailEnabled,
        emailMaintenanceDue: data.emailMaintenanceDue,
        emailMaintenanceOverdue: data.emailMaintenanceOverdue,
        reminderDaysBefore: data.reminderDaysBefore,
      },
      update: {
        inAppMaintenanceDue: data.inAppMaintenanceDue,
        inAppMaintenanceOverdue: data.inAppMaintenanceOverdue,
        inAppFaultAlerts: data.inAppFaultAlerts,
        emailEnabled: data.emailEnabled,
        emailMaintenanceDue: data.emailMaintenanceDue,
        emailMaintenanceOverdue: data.emailMaintenanceOverdue,
        reminderDaysBefore: data.reminderDaysBefore,
      },
    });

    revalidateNotificationViews();
    return {
      status: "success",
      message: "Bildirim tercihleriniz kaydedildi.",
    };
  } catch {
    return {
      status: "error",
      message: "Bildirim tercihleri kaydedilemedi. Lütfen tekrar deneyin.",
    };
  }
}

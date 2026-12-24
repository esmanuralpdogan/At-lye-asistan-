import { NotificationType } from "@/generated/prisma/enums";
import { formatDateTr } from "@/lib/format";
import {
  addDays,
  diffDateKeysInDays,
  MAX_REMINDER_DAYS_BEFORE,
  toIstanbulDateKey,
} from "@/lib/maintenance-schedule";
import { db } from "@/server/db";
import {
  sendMaintenanceReminderDigestEmail,
  type MaintenanceReminderEmailItem,
} from "@/server/email";
import { getDefaultNotificationPreferencesForRole } from "@/server/notifications";
import { createTenantDb } from "@/server/tenant-db";

export type MaintenanceReminderJobSummary = {
  dryRun: boolean;
  runAt: string;
  organizationsProcessed: number;
  plansEvaluated: number;
  inAppCreated: number;
  inAppSkippedDuplicates: number;
  emailsAttempted: number;
  emailsDelivered: number;
  emailsFailed: number;
  emailItemsSkippedDuplicates: number;
};

type CandidateEmailEntry = {
  planId: string;
  type: NotificationType;
  dedupKey: string;
  item: MaintenanceReminderEmailItem;
};

function buildReminderDedupKey(
  planId: string,
  type: NotificationType,
  dueDateKey: string
): string {
  const kind = type === NotificationType.MAINTENANCE_OVERDUE ? "overdue" : "due";
  return `maint:${planId}:${kind}:${dueDateKey}`;
}

function extractFirstName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return "Kullanıcı";
  return trimmed.split(/\s+/)[0] || trimmed;
}

/**
 * Tüm aktif işletmeler için günlük periyodik bakım kontrolünü çalıştırır.
 *
 * Performans ve güvenlik:
 * - Her işletme kendi `createTenantDb(organizationId)` kapsamıyla işlenir (kiracılar karışmaz).
 * - Uygulama içi bildirimler `createMany({ skipDuplicates: true })` ile toplu oluşturulur.
 * - Aynı plan + durum + bakım döngüsü için bildirim veya e-posta asla tekrar gönderilmez (`dedupKey`).
 * - Kullanıcı başına e-postalar tek özet e-posta olarak birleştirilir; hassas veri ve oturum linki içermez.
 */
export async function runDailyMaintenanceRemindersJob(options?: {
  dryRun?: boolean;
  now?: Date;
}): Promise<MaintenanceReminderJobSummary> {
  const dryRun = options?.dryRun ?? false;
  const now = options?.now ?? new Date();
  const todayKey = toIstanbulDateKey(now);
  const maxHorizonDate = addDays(
    new Date(`${todayKey}T23:59:59.999+03:00`),
    MAX_REMINDER_DAYS_BEFORE
  );

  const summary: MaintenanceReminderJobSummary = {
    dryRun,
    runAt: now.toISOString(),
    organizationsProcessed: 0,
    plansEvaluated: 0,
    inAppCreated: 0,
    inAppSkippedDuplicates: 0,
    emailsAttempted: 0,
    emailsDelivered: 0,
    emailsFailed: 0,
    emailItemsSkippedDuplicates: 0,
  };

  const organizations = await db.organization.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
    },
  });

  for (const org of organizations) {
    summary.organizationsProcessed += 1;
    const tenantDb = createTenantDb(org.id);

    const [plans, users] = await Promise.all([
      tenantDb.maintenancePlan.findMany({
        where: {
          isActive: true,
          machine: { archivedAt: null },
          nextDueAt: { lte: maxHorizonDate },
        },
        select: {
          id: true,
          title: true,
          nextDueAt: true,
          machineId: true,
          machine: {
            select: {
              code: true,
              name: true,
            },
          },
        },
        orderBy: { nextDueAt: "asc" },
      }),
      tenantDb.user.findMany({
        where: { isActive: true },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          notificationPreference: {
            select: {
              inAppMaintenanceDue: true,
              inAppMaintenanceOverdue: true,
              inAppFaultAlerts: true,
              emailEnabled: true,
              emailMaintenanceDue: true,
              emailMaintenanceOverdue: true,
              reminderDaysBefore: true,
            },
          },
        },
      }),
    ]);

    summary.plansEvaluated += plans.length;
    if (plans.length === 0 || users.length === 0) {
      continue;
    }

    const inAppBatch: Array<{
      organizationId: string;
      userId: string;
      machineId: string;
      planId: string;
      type: NotificationType;
      title: string;
      message: string;
      dedupKey: string;
    }> = [];

    const emailByUser = new Map<
      string,
      {
        userId: string;
        email: string;
        firstName: string;
        entries: CandidateEmailEntry[];
      }
    >();

    const allEmailDedupKeys = new Set<string>();

    for (const plan of plans) {
      const dueDateKey = toIstanbulDateKey(plan.nextDueAt);
      const daysUntilDue = diffDateKeysInDays(todayKey, dueDateKey);
      const isOverdue = daysUntilDue < 0;
      const overdueDays = isOverdue ? Math.abs(daysUntilDue) : 0;
      const notificationType = isOverdue
        ? NotificationType.MAINTENANCE_OVERDUE
        : NotificationType.MAINTENANCE_DUE;
      const dedupKey = buildReminderDedupKey(plan.id, notificationType, dueDateKey);
      const dueFormatted = formatDateTr(plan.nextDueAt.toISOString());

      const inAppTitle = isOverdue
        ? `Geciken bakım: ${plan.machine.code}`
        : daysUntilDue === 0
          ? `Bugün planlı bakım: ${plan.machine.code}`
          : `Yaklaşan bakım: ${plan.machine.code}`;

      const inAppMessage = isOverdue
        ? `${plan.machine.name} için "${plan.title}" bakımı ${overdueDays} gün gecikti (Plan tarihi: ${dueFormatted}).`
        : daysUntilDue === 0
          ? `${plan.machine.name} için "${plan.title}" bakımının zamanı bugün (${dueFormatted}).`
          : `${plan.machine.name} için "${plan.title}" bakımına ${daysUntilDue} gün kaldı (Tarih: ${dueFormatted}).`;

      for (const user of users) {
        const pref =
          user.notificationPreference ??
          getDefaultNotificationPreferencesForRole(user.role);

        // Kullanıcı eşiği dışında kalan yaklaşan planları atla
        if (!isOverdue && daysUntilDue > pref.reminderDaysBefore) {
          continue;
        }

        const wantsInApp = isOverdue
          ? pref.inAppMaintenanceOverdue
          : pref.inAppMaintenanceDue;

        if (wantsInApp) {
          inAppBatch.push({
            organizationId: org.id,
            userId: user.id,
            machineId: plan.machineId,
            planId: plan.id,
            type: notificationType,
            title: inAppTitle,
            message: inAppMessage,
            dedupKey,
          });
        }

        const wantsEmail =
          pref.emailEnabled &&
          (isOverdue ? pref.emailMaintenanceOverdue : pref.emailMaintenanceDue);

        if (wantsEmail) {
          allEmailDedupKeys.add(dedupKey);
          const bucket = emailByUser.get(user.id) ?? {
            userId: user.id,
            email: user.email,
            firstName: extractFirstName(user.fullName),
            entries: [],
          };
          bucket.entries.push({
            planId: plan.id,
            type: notificationType,
            dedupKey,
            item: {
              machineCode: plan.machine.code,
              machineName: plan.machine.name,
              planTitle: plan.title,
              nextDueAtIso: plan.nextDueAt.toISOString(),
              isOverdue,
              daysDelta: isOverdue ? overdueDays : daysUntilDue,
            },
          });
          emailByUser.set(user.id, bucket);
        }
      }
    }

    // 1. Uygulama içi bildirimleri toplu ve tekilleştirilmiş (skipDuplicates) olarak üret
    if (inAppBatch.length > 0) {
      if (dryRun) {
        const existingInApp = await tenantDb.notification.findMany({
          where: {
            dedupKey: { in: Array.from(new Set(inAppBatch.map((n) => n.dedupKey))) },
          },
          select: { userId: true, dedupKey: true },
        });
        const existingSet = new Set(
          existingInApp.map((row) => `${row.userId}|${row.dedupKey ?? ""}`)
        );
        const wouldCreate = inAppBatch.filter(
          (row) => !existingSet.has(`${row.userId}|${row.dedupKey}`)
        ).length;
        summary.inAppCreated += wouldCreate;
        summary.inAppSkippedDuplicates += inAppBatch.length - wouldCreate;
      } else {
        const created = await tenantDb.notification.createMany({
          data: inAppBatch,
          skipDuplicates: true,
        });
        summary.inAppCreated += created.count;
        summary.inAppSkippedDuplicates += Math.max(0, inAppBatch.length - created.count);
      }
    }

    // 2. E-posta gönderimi: daha önce gönderilmiş (userId, dedupKey) çiftlerini tek sorguda ele
    if (emailByUser.size > 0 && allEmailDedupKeys.size > 0) {
      const existingDeliveries = await tenantDb.maintenanceReminderDelivery.findMany({
        where: {
          channel: "EMAIL",
          dedupKey: { in: Array.from(allEmailDedupKeys) },
        },
        select: {
          userId: true,
          dedupKey: true,
        },
      });

      const deliveredSet = new Set(
        existingDeliveries.map((row) => `${row.userId}|${row.dedupKey}`)
      );

      for (const bucket of emailByUser.values()) {
        const freshEntries = bucket.entries.filter(
          (entry) => !deliveredSet.has(`${bucket.userId}|${entry.dedupKey}`)
        );
        summary.emailItemsSkippedDuplicates +=
          bucket.entries.length - freshEntries.length;

        if (freshEntries.length === 0) {
          continue;
        }

        summary.emailsAttempted += 1;

        if (dryRun) {
          summary.emailsDelivered += 1;
          continue;
        }

        const sendResult = await sendMaintenanceReminderDigestEmail({
          toEmail: bucket.email,
          recipientFirstName: bucket.firstName,
          organizationName: org.name,
          items: freshEntries.map((e) => e.item),
        });

        if (sendResult.delivered) {
          summary.emailsDelivered += 1;
          await tenantDb.maintenanceReminderDelivery.createMany({
            data: freshEntries.map((entry) => ({
              organizationId: org.id,
              userId: bucket.userId,
              planId: entry.planId,
              type: entry.type,
              channel: "EMAIL",
              dedupKey: entry.dedupKey,
            })),
            skipDuplicates: true,
          });
        } else {
          summary.emailsFailed += 1;
        }
      }
    }
  }

  return summary;
}

import { z } from "zod";
import { MAX_REMINDER_DAYS_BEFORE } from "@/lib/maintenance-schedule";

const CUID_OR_ID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

export const notificationIdSchema = z
  .string()
  .trim()
  .regex(CUID_OR_ID_REGEX, "Geçersiz bildirim kimliği.");

export const NOTIFICATION_LIST_FILTERS = ["all", "unread"] as const;
export type NotificationListFilter = (typeof NOTIFICATION_LIST_FILTERS)[number];

export const NOTIFICATION_CATEGORY_FILTERS = ["all", "maintenance", "fault"] as const;
export type NotificationCategoryFilter = (typeof NOTIFICATION_CATEGORY_FILTERS)[number];

export const notificationListQuerySchema = z.object({
  durum: z
    .enum(NOTIFICATION_LIST_FILTERS)
    .optional()
    .catch("all")
    .transform((val) => val ?? "all"),
  kategori: z
    .enum(NOTIFICATION_CATEGORY_FILTERS)
    .optional()
    .catch("all")
    .transform((val) => val ?? "all"),
  sayfa: z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .catch(1)
    .transform((val) => val ?? 1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .catch(20)
    .transform((val) => val ?? 20),
});

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;

export const notificationPatchBodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("mark_read"),
    notificationId: notificationIdSchema,
  }),
  z.object({
    action: z.literal("mark_all_read"),
  }),
]);

export const notificationPreferencesSchema = z.object({
  inAppMaintenanceDue: z.boolean(),
  inAppMaintenanceOverdue: z.boolean(),
  inAppFaultAlerts: z.boolean(),
  emailEnabled: z.boolean(),
  emailMaintenanceDue: z.boolean(),
  emailMaintenanceOverdue: z.boolean(),
  reminderDaysBefore: z
    .number()
    .int("Hatırlatma süresi tam sayı olmalıdır.")
    .min(1, "En az 1 gün önce hatırlatma seçilmelidir.")
    .max(
      MAX_REMINDER_DAYS_BEFORE,
      `Hatırlatma süresi en fazla ${MAX_REMINDER_DAYS_BEFORE} gün olabilir.`
    ),
});

export type NotificationPreferencesInput = z.infer<typeof notificationPreferencesSchema>;

export const cronMaintenanceTriggerSchema = z.object({
  dryRun: z.boolean().optional().default(false),
});

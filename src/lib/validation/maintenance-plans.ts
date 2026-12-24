import { z } from "zod";
import { parseDateInputToMiddayUtc } from "@/lib/maintenance-schedule";

const DATE_INPUT_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const CUID_OR_ID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

function isValidCalendarDate(value: string): boolean {
  if (!DATE_INPUT_REGEX.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const optionalDateInputSchema = z
  .string()
  .trim()
  .optional()
  .default("")
  .refine((val) => val === "" || isValidCalendarDate(val), {
    message: "Geçerli bir tarih seçin (YYYY-AA-GG).",
  })
  .transform((val) => (val === "" ? null : parseDateInputToMiddayUtc(val)));

const requiredDateInputSchema = z
  .string()
  .trim()
  .min(1, "Sonraki bakım tarihi zorunludur.")
  .refine((val) => isValidCalendarDate(val), {
    message: "Geçerli bir tarih seçin (YYYY-AA-GG).",
  })
  .transform((val) => parseDateInputToMiddayUtc(val));

const optionalCostSchema = z
  .string()
  .trim()
  .optional()
  .default("")
  .refine(
    (val) => {
      if (val === "") return true;
      const normalized = val.replace(",", ".");
      const num = Number(normalized);
      return Number.isFinite(num) && num >= 0 && num <= 10_000_000;
    },
    { message: "Maliyet 0 veya daha büyük geçerli bir sayı olmalıdır." }
  )
  .transform((val) => {
    if (val === "") return null;
    return Math.round(Number(val.replace(",", ".")) * 100) / 100;
  });

export const maintenancePlanIdSchema = z
  .string()
  .trim()
  .regex(CUID_OR_ID_REGEX, "Geçersiz bakım planı kimliği.");

export const maintenancePlanFormSchema = z.object({
  machineId: z
    .string()
    .trim()
    .regex(CUID_OR_ID_REGEX, "Lütfen geçerli bir makine seçin."),
  title: z
    .string()
    .trim()
    .min(3, "Plan başlığı en az 3 karakter olmalıdır.")
    .max(120, "Plan başlığı en fazla 120 karakter olabilir."),
  description: z
    .string()
    .trim()
    .max(1000, "Açıklama en fazla 1000 karakter olabilir.")
    .optional()
    .default("")
    .transform((val) => (val.length === 0 ? null : val)),
  intervalDays: z
    .string()
    .trim()
    .min(1, "Bakım periyodu zorunludur.")
    .refine(
      (val) => {
        if (!/^\d+$/.test(val)) return false;
        const num = Number(val);
        return Number.isInteger(num) && num >= 1 && num <= 3650;
      },
      { message: "Periyot 1 ile 3650 gün arasında bir tam sayı olmalıdır." }
    )
    .transform((val) => Number(val)),
  lastCompletedAt: optionalDateInputSchema,
  nextDueAt: requiredDateInputSchema,
  isActive: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (typeof val === "boolean") return val;
      if (val === "false" || val === "0" || val === "off") return false;
      return true;
    }),
});

export type MaintenancePlanFormRawValues = {
  machineId: string;
  title: string;
  description: string;
  intervalDays: string;
  lastCompletedAt: string;
  nextDueAt: string;
  isActive: boolean;
};

export const completeMaintenancePlanSchema = z.object({
  planId: maintenancePlanIdSchema,
  summary: z
    .string()
    .trim()
    .min(3, "Yapılan işlem özeti en az 3 karakter olmalıdır.")
    .max(200, "Yapılan işlem özeti en fazla 200 karakter olabilir."),
  details: z
    .string()
    .trim()
    .max(2000, "Detay notu en fazla 2000 karakter olabilir.")
    .optional()
    .default("")
    .transform((val) => (val.length === 0 ? null : val)),
  replacedParts: z
    .string()
    .trim()
    .max(500, "Değiştirilen parçalar en fazla 500 karakter olabilir.")
    .optional()
    .default("")
    .transform((val) => (val.length === 0 ? null : val)),
  durationMinutes: z
    .string()
    .trim()
    .min(1, "İşlem süresi zorunludur.")
    .refine(
      (val) => {
        if (!/^\d+$/.test(val)) return false;
        const num = Number(val);
        return Number.isInteger(num) && num >= 1 && num <= 10080;
      },
      { message: "İşlem süresi 1 ile 10080 dakika arasında olmalıdır." }
    )
    .transform((val) => Number(val)),
  cost: optionalCostSchema,
  performedAt: optionalDateInputSchema,
});

export type CompleteMaintenanceRawValues = {
  planId: string;
  summary: string;
  details: string;
  replacedParts: string;
  durationMinutes: string;
  cost: string;
  performedAt: string;
};

export const MAINTENANCE_LIST_FILTERS = [
  "all",
  "overdue",
  "upcoming",
  "scheduled",
  "inactive",
] as const;

export type MaintenanceListFilter = (typeof MAINTENANCE_LIST_FILTERS)[number];

export const maintenancePlanFilterSchema = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  durum: z
    .enum(MAINTENANCE_LIST_FILTERS)
    .optional()
    .catch("all")
    .transform((val) => val ?? "all"),
  makine: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && CUID_OR_ID_REGEX.test(val) ? val : undefined)),
  sayfa: z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .catch(1)
    .transform((val) => val ?? 1),
});

export type MaintenancePlanFilterInput = z.infer<typeof maintenancePlanFilterSchema>;

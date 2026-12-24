import * as z from "zod";
import { FaultCategory } from "@/generated/prisma/enums";

export const RECURRING_FAULT_WINDOW_DAYS = 30;
export const RECURRING_FAULT_THRESHOLD = 3;
export const MACHINE_HISTORY_DEFAULT_LIMIT = 12;
export const MACHINE_HISTORY_MAX_LIMIT = 30;
export const MACHINE_HISTORY_EXPORT_MAX_ROWS = 2000;

export const FAULT_CATEGORY_LIST: ReadonlyArray<FaultCategory> = [
  FaultCategory.MECHANICAL,
  FaultCategory.ELECTRICAL,
  FaultCategory.HYDRAULIC,
  FaultCategory.PNEUMATIC,
  FaultCategory.SOFTWARE,
  FaultCategory.THERMAL,
  FaultCategory.OTHER,
];

export const MACHINE_HISTORY_EVENT_TYPES = [
  "tumu",
  "ariza",
  "cozum",
  "bakim",
] as const;

export type MachineHistoryEventTypeFilter =
  (typeof MACHINE_HISTORY_EVENT_TYPES)[number];

export const MACHINE_HISTORY_EVENT_TYPE_LABELS: Record<
  MachineHistoryEventTypeFilter,
  string
> = {
  tumu: "Tüm kayıtlar",
  ariza: "Arızalar",
  cozum: "Çözüm ve onarımlar",
  bakim: "Periyodik bakım ve kontroller",
};

export const MACHINE_HISTORY_PERIODS = [
  "tumu",
  "7g",
  "30g",
  "90g",
  "365g",
] as const;

export type MachineHistoryPeriodFilter =
  (typeof MACHINE_HISTORY_PERIODS)[number];

export const MACHINE_HISTORY_PERIOD_LABELS: Record<
  MachineHistoryPeriodFilter,
  string
> = {
  tumu: "Tüm zamanlar",
  "7g": "Son 7 gün",
  "30g": "Son 30 gün",
  "90g": "Son 90 gün",
  "365g": "Son 1 yıl",
};

export const MACHINE_HISTORY_PERIOD_DAYS: Record<
  Exclude<MachineHistoryPeriodFilter, "tumu">,
  number
> = {
  "7g": 7,
  "30g": 30,
  "90g": 90,
  "365g": 365,
};

export const faultCategorySchema = z.enum(
  [
    FaultCategory.MECHANICAL,
    FaultCategory.ELECTRICAL,
    FaultCategory.HYDRAULIC,
    FaultCategory.PNEUMATIC,
    FaultCategory.SOFTWARE,
    FaultCategory.THERMAL,
    FaultCategory.OTHER,
  ],
  {
    error: "Geçerli bir arıza kategorisi seçin.",
  }
);

export const machineHistoryEventTypeSchema = z.enum(MACHINE_HISTORY_EVENT_TYPES);
export const machineHistoryPeriodSchema = z.enum(MACHINE_HISTORY_PERIODS);

function parseNonNegativeInt(
  value: string | undefined,
  fallback: number,
  max: number
): number {
  if (!value) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback;
  }
  return Math.min(parsed, max);
}

function parseRecurringOnlyFlag(value: string | undefined): boolean {
  if (!value) {
    return false;
  }
  const normalized = value.trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "evet";
}

export const machineHistoryFilterSchema = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  tur: machineHistoryEventTypeSchema.optional().catch("tumu").default("tumu"),
  kategori: faultCategorySchema.optional().catch(undefined),
  donem: machineHistoryPeriodSchema.optional().catch("tumu").default("tumu"),
  tekrar: z
    .string()
    .optional()
    .transform((value) => parseRecurringOnlyFlag(value)),
});

export type MachineHistoryFilterQuery = z.output<
  typeof machineHistoryFilterSchema
>;

export const machineHistoryPageQuerySchema = machineHistoryFilterSchema.extend({
  faultOffset: z
    .string()
    .optional()
    .transform((value) => parseNonNegativeInt(value, 0, 10_000)),
  logOffset: z
    .string()
    .optional()
    .transform((value) => parseNonNegativeInt(value, 0, 10_000)),
  limit: z
    .string()
    .optional()
    .transform((value) => {
      const parsed = parseNonNegativeInt(
        value,
        MACHINE_HISTORY_DEFAULT_LIMIT,
        MACHINE_HISTORY_MAX_LIMIT
      );
      return parsed < 1 ? MACHINE_HISTORY_DEFAULT_LIMIT : parsed;
    }),
});

export type MachineHistoryPageQuery = z.output<
  typeof machineHistoryPageQuerySchema
>;

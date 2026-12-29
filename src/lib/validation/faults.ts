import * as z from "zod";
import {
  AiFeedbackRating,
  FaultCategory,
  FaultPriority,
  FaultStatus,
} from "@/generated/prisma/enums";
import { machineIdSchema } from "@/lib/validation/machines";

export const FAULT_PRIORITY_LIST: ReadonlyArray<FaultPriority> = [
  FaultPriority.LOW,
  FaultPriority.MEDIUM,
  FaultPriority.HIGH,
  FaultPriority.CRITICAL,
];

export const FAULT_STATUS_LIST: ReadonlyArray<FaultStatus> = [
  FaultStatus.OPEN,
  FaultStatus.INVESTIGATING,
  FaultStatus.IN_PROGRESS,
  FaultStatus.RESOLVED,
  FaultStatus.CLOSED,
];

export const MAX_FAULT_PHOTOS = 5;
export const MAX_FAULT_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_FAULT_PHOTO_DIMENSION = 1600;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const faultPrioritySchema = z.enum(
  [
    FaultPriority.LOW,
    FaultPriority.MEDIUM,
    FaultPriority.HIGH,
    FaultPriority.CRITICAL,
  ],
  {
    error: "Geçerli bir aciliyet seviyesi seçin.",
  }
);

export const faultStatusSchema = z.enum(
  [
    FaultStatus.OPEN,
    FaultStatus.INVESTIGATING,
    FaultStatus.IN_PROGRESS,
    FaultStatus.RESOLVED,
    FaultStatus.CLOSED,
  ],
  {
    error: "Geçerli bir arıza durumu seçin.",
  }
);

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

export const aiFeedbackRatingSchema = z.enum(
  [AiFeedbackRating.HELPFUL, AiFeedbackRating.NOT_HELPFUL],
  {
    error: "Geçerli bir geri bildirim seçimi yapın.",
  }
);

export const faultIdSchema = z
  .string({ error: "Arıza kimliği gereklidir." })
  .trim()
  .min(1, { error: "Arıza kimliği geçersiz." })
  .max(64, { error: "Arıza kimliği geçersiz." });

export const faultMediaIdSchema = z
  .string({ error: "Dosya kimliği gereklidir." })
  .trim()
  .min(1, { error: "Dosya kimliği geçersiz." })
  .max(64, { error: "Dosya kimliği geçersiz." });

const MAX_PAST_DAYS = 30;
const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;

const NAIVE_DATETIME_LOCAL_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;

function parseDateWithIstanbulFallback(raw: string): Date {
  const normalized = NAIVE_DATETIME_LOCAL_PATTERN.test(raw) ? `${raw}+03:00` : raw;
  return new Date(normalized);
}

function parseStartedAtValue(value: string, ctx: z.RefinementCtx): Date {
  const trimmed = value.trim();
  if (!trimmed) {
    return new Date();
  }

  const parsed = parseDateWithIstanbulFallback(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    ctx.addIssue({
      code: "custom",
      message: "Geçerli bir arıza başlangıç zamanı girin.",
    });
    return z.NEVER;
  }

  const now = Date.now();
  if (parsed.getTime() > now + MAX_FUTURE_SKEW_MS) {
    ctx.addIssue({
      code: "custom",
      message: "Arıza başlangıç zamanı gelecek bir saat olamaz.",
    });
    return z.NEVER;
  }

  const minAllowed = now - MAX_PAST_DAYS * 24 * 60 * 60 * 1000;
  if (parsed.getTime() < minAllowed) {
    ctx.addIssue({
      code: "custom",
      message: `Arıza başlangıç zamanı en fazla ${MAX_PAST_DAYS} gün öncesi olabilir.`,
    });
    return z.NEVER;
  }

  return parsed;
}

function parseBooleanFlag(value: unknown): boolean {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "yes" || normalized === "on";
  }
  return false;
}

export const faultReportFormSchema = z.object({
  machineId: machineIdSchema,
  title: z
    .string({ error: "Arıza başlığı gereklidir." })
    .trim()
    .min(3, { error: "Arıza başlığı en az 3 karakter olmalıdır." })
    .max(140, { error: "Arıza başlığı en fazla 140 karakter olabilir." }),
  description: z
    .string({ error: "Arıza açıklaması gereklidir." })
    .trim()
    .min(5, { error: "Arıza açıklaması en az 5 karakter olmalıdır." })
    .max(2000, { error: "Arıza açıklaması en fazla 2000 karakter olabilir." }),
  priority: faultPrioritySchema,
  machineStopped: z.preprocess(parseBooleanFlag, z.boolean()),
  startedAt: z.string().default("").transform(parseStartedAtValue),
});

export type FaultReportFormRawValues = {
  machineId: string;
  title: string;
  description: string;
  priority: FaultPriority;
  machineStopped: boolean;
  startedAt: string;
};

export type FaultReportParsedInput = z.output<typeof faultReportFormSchema>;

export const faultAssignmentFilterSchema = z.enum(["bana", "atanmamis"]);

export const faultListQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  durum: faultStatusSchema.optional().catch(undefined),
  aciliyet: faultPrioritySchema.optional().catch(undefined),
  makine: machineIdSchema.optional().catch(undefined),
  atama: faultAssignmentFilterSchema.optional().catch(undefined),
  sayfa: z
    .string()
    .optional()
    .transform((value) => {
      if (!value) {
        return 1;
      }
      const parsed = Number.parseInt(value, 10);
      return Number.isFinite(parsed) && parsed >= 1 ? Math.min(parsed, 10_000) : 1;
    }),
});

export type FaultListQuery = z.output<typeof faultListQuerySchema>;

export const assignedFaultsStatusFilterSchema = z.enum([
  "aktif",
  "havuz",
  "tumu",
  FaultStatus.OPEN,
  FaultStatus.INVESTIGATING,
  FaultStatus.IN_PROGRESS,
  FaultStatus.RESOLVED,
  FaultStatus.CLOSED,
]);

export type AssignedFaultsStatusFilter = z.output<typeof assignedFaultsStatusFilterSchema>;

export const assignedFaultsQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  durum: assignedFaultsStatusFilterSchema.optional().catch("aktif").default("aktif"),
  aciliyet: faultPrioritySchema.optional().catch(undefined),
  sayfa: z
    .string()
    .optional()
    .transform((value) => {
      if (!value) {
        return 1;
      }
      const parsed = Number.parseInt(value, 10);
      return Number.isFinite(parsed) && parsed >= 1 ? Math.min(parsed, 10_000) : 1;
    }),
});

export type AssignedFaultsQuery = z.output<typeof assignedFaultsQuerySchema>;

export const technicianIdSchema = z
  .string({ error: "Teknisyen kimliği geçersiz." })
  .trim()
  .min(1, { error: "Teknisyen kimliği geçersiz." })
  .max(64, { error: "Teknisyen kimliği geçersiz." });

export const assignFaultTechnicianSchema = z.object({
  faultId: faultIdSchema,
  assigneeId: z
    .union([technicianIdSchema, z.literal(""), z.null()])
    .transform((value) => (value && value.length > 0 ? value : null)),
});

export const updateFaultStatusSchema = z.object({
  faultId: faultIdSchema,
  targetStatus: faultStatusSchema,
  note: z
    .string()
    .trim()
    .max(500, { error: "Durum notu en fazla 500 karakter olabilir." })
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
});

function parseOptionalResolvedAtValue(value: string, ctx: z.RefinementCtx): Date | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const parsed = parseDateWithIstanbulFallback(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    ctx.addIssue({
      code: "custom",
      message: "Geçerli bir çözüm bitiş zamanı girin.",
    });
    return z.NEVER;
  }

  const now = Date.now();
  if (parsed.getTime() > now + MAX_FUTURE_SKEW_MS) {
    ctx.addIssue({
      code: "custom",
      message: "Çözüm bitiş zamanı gelecek bir saat olamaz.",
    });
    return z.NEVER;
  }

  return parsed;
}

function parseLaborMinutes(value: unknown, ctx: z.RefinementCtx): number {
  const raw =
    typeof value === "number"
      ? String(value)
      : typeof value === "string"
        ? value.trim()
        : "";

  if (!raw) {
    ctx.addIssue({
      code: "custom",
      message: "İşçilik süresi (dakika) gereklidir.",
    });
    return z.NEVER;
  }

  if (!/^\d+$/.test(raw)) {
    ctx.addIssue({
      code: "custom",
      message: "İşçilik süresi tam sayı (dakika) olmalıdır.",
    });
    return z.NEVER;
  }

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    ctx.addIssue({
      code: "custom",
      message: "İşçilik süresi en az 1 dakika olmalıdır.",
    });
    return z.NEVER;
  }

  if (parsed > 10_000) {
    ctx.addIssue({
      code: "custom",
      message: "İşçilik süresi en fazla 10.000 dakika olabilir.",
    });
    return z.NEVER;
  }

  return parsed;
}

export const faultResolutionFormSchema = z.object({
  faultId: faultIdSchema,
  summary: z
    .string({ error: "Yapılan işlem açıklaması gereklidir." })
    .trim()
    .min(5, { error: "Yapılan işlem en az 5 karakter olmalıdır." })
    .max(200, { error: "Yapılan işlem özeti en fazla 200 karakter olabilir." }),
  details: z
    .string()
    .trim()
    .max(2000, { error: "İşlem detayı en fazla 2000 karakter olabilir." })
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  replacedParts: z
    .string()
    .trim()
    .max(1000, { error: "Kullanılan parça bilgisi en fazla 1000 karakter olabilir." })
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  laborMinutes: z.unknown().transform(parseLaborMinutes),
  resolvedAt: z.string().default("").transform(parseOptionalResolvedAtValue),
  markAsResolved: z.preprocess(parseBooleanFlag, z.boolean()),
});

export type FaultResolutionFormRawValues = {
  summary: string;
  details: string;
  replacedParts: string;
  laborMinutes: string;
  resolvedAt: string;
  markAsResolved: boolean;
};

export const updateFaultCategorySchema = z.object({
  faultId: faultIdSchema,
  category: faultCategorySchema,
});

export const aiAnalysisFeedbackSchema = z.object({
  faultId: faultIdSchema,
  rating: aiFeedbackRatingSchema,
  note: z
    .string()
    .trim()
    .max(500, { error: "Geri bildirim notu en fazla 500 karakter olabilir." })
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
});

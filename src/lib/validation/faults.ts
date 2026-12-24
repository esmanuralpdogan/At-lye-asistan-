import * as z from "zod";
import { FaultPriority, FaultStatus } from "@/generated/prisma/enums";
import { machineIdSchema } from "@/lib/validation/machines";

export const FAULT_PRIORITY_LIST: ReadonlyArray<FaultPriority> = [
  FaultPriority.LOW,
  FaultPriority.MEDIUM,
  FaultPriority.HIGH,
  FaultPriority.CRITICAL,
];

export const FAULT_STATUS_LIST: ReadonlyArray<FaultStatus> = [
  FaultStatus.OPEN,
  FaultStatus.IN_PROGRESS,
  FaultStatus.WAITING_PART,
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
    FaultStatus.IN_PROGRESS,
    FaultStatus.WAITING_PART,
    FaultStatus.RESOLVED,
    FaultStatus.CLOSED,
  ],
  {
    error: "Geçerli bir arıza durumu seçin.",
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

function parseStartedAtValue(value: string, ctx: z.RefinementCtx): Date {
  const trimmed = value.trim();
  if (!trimmed) {
    return new Date();
  }

  const parsed = new Date(trimmed);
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

import * as z from "zod";
import { MachineCriticality, MachineStatus } from "@/generated/prisma/enums";

export const MACHINE_STATUS_LIST: ReadonlyArray<MachineStatus> = [
  MachineStatus.ACTIVE,
  MachineStatus.FAULTY,
  MachineStatus.IN_MAINTENANCE,
  MachineStatus.INACTIVE,
];

export const MACHINE_CRITICALITY_LIST: ReadonlyArray<MachineCriticality> = [
  MachineCriticality.LOW,
  MachineCriticality.MEDIUM,
  MachineCriticality.HIGH,
  MachineCriticality.CRITICAL,
];

export const machineStatusSchema = z.enum(
  [
    MachineStatus.ACTIVE,
    MachineStatus.FAULTY,
    MachineStatus.IN_MAINTENANCE,
    MachineStatus.INACTIVE,
  ],
  {
    error: "Geçerli bir makine durumu seçin.",
  }
);

export const machineCriticalitySchema = z.enum(
  [
    MachineCriticality.LOW,
    MachineCriticality.MEDIUM,
    MachineCriticality.HIGH,
    MachineCriticality.CRITICAL,
  ],
  {
    error: "Geçerli bir kritiklik seviyesi seçin.",
  }
);

export const machineIdSchema = z
  .string({ error: "Makine kimliği gereklidir." })
  .trim()
  .min(1, { error: "Makine kimliği geçersiz." })
  .max(64, { error: "Makine kimliği geçersiz." });

const optionalTrimmedText = (maxLen: number, label: string) =>
  z
    .string()
    .trim()
    .max(maxLen, { error: `${label} en fazla ${maxLen} karakter olabilir.` })
    .transform((value) => (value.length > 0 ? value : null));

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseOptionalDateString(value: string, ctx: z.RefinementCtx): Date | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const match = ISO_DATE_PATTERN.exec(trimmed);
  if (!match) {
    ctx.addIssue({
      code: "custom",
      message: "Geçerli bir kurulum tarihi seçin.",
    });
    return z.NEVER;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1950 || year > 2100) {
    ctx.addIssue({
      code: "custom",
      message: "Kurulum yılı 1950 ile 2100 arasında olmalıdır.",
    });
    return z.NEVER;
  }

  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Geçersiz takvim tarihi girdiniz.",
    });
    return z.NEVER;
  }

  const maxAllowed = new Date();
  maxAllowed.setUTCFullYear(maxAllowed.getUTCFullYear() + 1);
  if (parsed > maxAllowed) {
    ctx.addIssue({
      code: "custom",
      message: "Kurulum tarihi en fazla 1 yıl ileri bir tarih olabilir.",
    });
    return z.NEVER;
  }

  return parsed;
}

const CURRENCY_INPUT_PATTERN = /^\d+(?:[.,]\d{1,2})?$/;

function parseOptionalHourlyDowntimeCost(value: string, ctx: z.RefinementCtx): number | null {
  const trimmed = value.trim().replace(/\s+/g, "");
  if (!trimmed) {
    return null;
  }

  if (!CURRENCY_INPUT_PATTERN.test(trimmed)) {
    ctx.addIssue({
      code: "custom",
      message:
        "Saatlik duruş maliyeti sıfır veya pozitif bir sayı olmalıdır (en fazla 2 ondalık basamak, ör. 1500 veya 1500,50).",
    });
    return z.NEVER;
  }

  const normalized = Number(trimmed.replace(",", "."));
  if (!Number.isFinite(normalized) || normalized < 0 || normalized > 99_999_999.99) {
    ctx.addIssue({
      code: "custom",
      message: "Saatlik duruş maliyeti 0 ile 99.999.999,99 TL arasında olmalıdır.",
    });
    return z.NEVER;
  }

  return Math.round(normalized * 100) / 100;
}

export const machineFormSchema = z.object({
  name: z
    .string({ error: "Makine adı gereklidir." })
    .trim()
    .min(2, { error: "Makine adı en az 2 karakter olmalıdır." })
    .max(120, { error: "Makine adı en fazla 120 karakter olabilir." }),
  code: z
    .string({ error: "Makine kodu gereklidir." })
    .trim()
    .min(2, { error: "Makine kodu en az 2 karakter olmalıdır." })
    .max(32, { error: "Makine kodu en fazla 32 karakter olabilir." })
    .transform((value) => value.toUpperCase())
    .refine((value) => /^[A-Z0-9][A-Z0-9._-]*$/.test(value), {
      error:
        "Makine kodu harf veya rakamla başlamalı; yalnızca harf, rakam, tire (-), nokta (.) veya alt çizgi (_) içerebilir (ör. CNC-01).",
    }),
  serialNumber: optionalTrimmedText(100, "Seri numarası"),
  brand: optionalTrimmedText(80, "Marka"),
  model: optionalTrimmedText(80, "Model"),
  location: optionalTrimmedText(120, "Konum"),
  installedAt: z.string().transform(parseOptionalDateString),
  criticality: machineCriticalitySchema,
  status: machineStatusSchema,
  hourlyDowntimeCost: z.string().transform(parseOptionalHourlyDowntimeCost),
});

export type MachineFormRawValues = {
  name: string;
  code: string;
  serialNumber: string;
  brand: string;
  model: string;
  location: string;
  installedAt: string;
  criticality: MachineCriticality;
  status: MachineStatus;
  hourlyDowntimeCost: string;
};

export type MachineFormParsedInput = z.output<typeof machineFormSchema>;

export const machineArchiveFilterSchema = z.enum(["active", "archived", "all"]);
export type MachineArchiveFilter = z.infer<typeof machineArchiveFilterSchema>;

export const machineSortSchema = z.enum([
  "newest",
  "name_asc",
  "name_desc",
  "criticality_desc",
  "cost_desc",
]);
export type MachineSortOption = z.infer<typeof machineSortSchema>;

export const machineListQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  durum: machineStatusSchema.optional().catch(undefined),
  kritiklik: machineCriticalitySchema.optional().catch(undefined),
  arsiv: machineArchiveFilterSchema.optional().catch(undefined),
  sira: machineSortSchema.optional().catch(undefined),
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

export type MachineListQuery = z.output<typeof machineListQuerySchema>;

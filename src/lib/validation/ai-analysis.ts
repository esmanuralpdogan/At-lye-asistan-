import * as z from "zod";
import {
  AiConfidenceLevel,
  FaultCategory,
  FaultPriority,
} from "@/generated/prisma/enums";
import { faultPrioritySchema } from "@/lib/validation/faults";

export const FAULT_CATEGORY_LIST: ReadonlyArray<FaultCategory> = [
  FaultCategory.MECHANICAL,
  FaultCategory.ELECTRICAL,
  FaultCategory.HYDRAULIC,
  FaultCategory.PNEUMATIC,
  FaultCategory.SOFTWARE,
  FaultCategory.THERMAL,
  FaultCategory.OTHER,
];

export const AI_CONFIDENCE_LIST: ReadonlyArray<AiConfidenceLevel> = [
  AiConfidenceLevel.LOW,
  AiConfidenceLevel.MEDIUM,
  AiConfidenceLevel.HIGH,
];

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
    error: "Geçerli bir arıza kategorisi belirtilmelidir.",
  }
);

export const aiConfidenceLevelSchema = z.enum(
  [AiConfidenceLevel.LOW, AiConfidenceLevel.MEDIUM, AiConfidenceLevel.HIGH],
  {
    error: "Geçerli bir güven seviyesi belirtilmelidir.",
  }
);

const trimmedItemSchema = (minLength: number, maxLength: number) =>
  z
    .string()
    .trim()
    .min(minLength, { error: `Madde en az ${minLength} karakter olmalıdır.` })
    .max(maxLength, { error: `Madde en fazla ${maxLength} karakter olabilir.` });

/**
 * Claude modelinden dönen yapılandırılmış arıza analizi çıktısının Zod şeması.
 * Model çıktısı her zaman güvenilmez dış girdi olarak ele alınır ve bu şemadan geçirilir.
 */
export const aiAnalysisOutputSchema = z.object({
  suggestedCategory: faultCategorySchema,
  suggestedPriority: faultPrioritySchema,
  confidenceLevel: aiConfidenceLevelSchema,
  summary: z
    .string({ error: "Analiz özeti gereklidir." })
    .trim()
    .min(10, { error: "Analiz özeti en az 10 karakter olmalıdır." })
    .max(1200, { error: "Analiz özeti en fazla 1200 karakter olabilir." }),
  probableCauses: z
    .array(trimmedItemSchema(3, 300))
    .min(1, { error: "En az bir olası neden belirtilmelidir." })
    .max(6, { error: "En fazla 6 olası neden belirtilebilir." }),
  suggestedSteps: z
    .array(trimmedItemSchema(3, 400))
    .min(1, { error: "En az bir çözüm adımı belirtilmelidir." })
    .max(8, { error: "En fazla 8 çözüm adımı belirtilebilir." }),
  safetyWarnings: z
    .array(trimmedItemSchema(3, 350))
    .max(6, { error: "En fazla 6 güvenlik uyarısı belirtilebilir." })
    .default([]),
});

export type AiAnalysisOutput = z.output<typeof aiAnalysisOutputSchema>;

export const stringArrayJsonSchema = z.array(z.string().trim().min(1)).catch([]);

export function parseJsonStringArray(value: unknown): string[] {
  const parsed = stringArrayJsonSchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

/**
 * Elektrik, basınç (hidrolik/pnömatik), yüksek ısı veya kesici/hareketli mekanizma risklerinde
 * zorunlu "önce enerjiyi kes" güvenlik uyarısı.
 */
export const MANDATORY_ENERGY_ISOLATION_WARNING =
  "Müdahaleden önce makinenin ana şalterinden elektrik enerjisini kesin, şalteri kilitleyip uyarı etiketi asın ve hatlardaki hidrolik/pnömatik basıncın tamamen boşaldığından emin olun.";

const ENERGY_HAZARD_CATEGORIES = new Set<FaultCategory>([
  FaultCategory.ELECTRICAL,
  FaultCategory.HYDRAULIC,
  FaultCategory.PNEUMATIC,
  FaultCategory.THERMAL,
]);

const ENERGY_HAZARD_PATTERN =
  /\b(elektrik|volt|gerilim|akım|faz|sigorta|pano|şalter|kısa devre|kaçak|kablo|motor|inverter|sürücü|basınç|hidrolik|pnömatik|hava hattı|kompresör|piston|valf|hortum|yağ basıncı|buhar|yüksek ısı|sıcak|yanık|pres|giyotin|kesici)\b/i;

const ALREADY_HAS_ISOLATION_PATTERN =
  /(enerjiyi\s+kes|elektriği\s+kes|şalteri\s+kapat|basıncı\s+boşalt|enerji\s+izolasyonu|loto)/i;

const NEGATED_ISOLATION_PATTERN =
  /(gerek\s+yok|gerekmez|kesmeden|kesmeyin|kapatmadan|kapatmayın|boşaltmadan|zorunlu\s+değil)/i;

/**
 * Model çıktısı elektrik/basınç/yüksek risk içeriyorsa 'önce enerjiyi kes' uyarısının
 * güvenlik uyarıları listesinin ilk sırasında yer almasını garanti eder.
 */
export function enforceMandatorySafetyWarnings(
  output: AiAnalysisOutput,
  contextText: string
): AiAnalysisOutput {
  const combinedText = [
    contextText,
    output.summary,
    ...output.probableCauses,
    ...output.suggestedSteps,
    ...output.safetyWarnings,
  ].join(" ");

  const requiresEnergyIsolation =
    ENERGY_HAZARD_CATEGORIES.has(output.suggestedCategory) ||
    output.suggestedPriority === FaultPriority.CRITICAL ||
    ENERGY_HAZARD_PATTERN.test(combinedText);

  if (!requiresEnergyIsolation) {
    return output;
  }

  const alreadyHasWarning = output.safetyWarnings.some(
    (warning) =>
      ALREADY_HAS_ISOLATION_PATTERN.test(warning) &&
      !NEGATED_ISOLATION_PATTERN.test(warning)
  );

  if (alreadyHasWarning) {
    return output;
  }

  const nextWarnings = [MANDATORY_ENERGY_ISOLATION_WARNING, ...output.safetyWarnings].slice(0, 6);

  return {
    ...output,
    safetyWarnings: nextWarnings,
  };
}

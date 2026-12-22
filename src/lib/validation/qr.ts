import * as z from "zod";
import { machineIdSchema } from "@/lib/validation/machines";

export const QR_IMAGE_FORMATS = ["png", "svg"] as const;
export type QrImageFormat = (typeof QR_IMAGE_FORMATS)[number];

export const QR_IMAGE_SIZES = [256, 384, 512, 768, 1024] as const;
export type QrImageSize = (typeof QR_IMAGE_SIZES)[number];

export const QR_LABEL_LAYOUTS = ["grid-4", "grid-6", "single"] as const;
export type QrLabelLayout = (typeof QR_LABEL_LAYOUTS)[number];

/**
 * `/m/[token]` rotasındaki QR token parametresini doğrular.
 * Yeni üretilen tokenlar 24 bayt (192 bit) -> 32 karakter base64url formatındadır.
 */
export const qrTokenSchema = z
  .string({ error: "QR kodu geçersiz." })
  .trim()
  .min(16, { error: "QR kodu geçersiz." })
  .max(128, { error: "QR kodu geçersiz." })
  .regex(/^[A-Za-z0-9_-]+$/, { error: "QR kodu geçersiz karakterler içeriyor." });

export const qrImageQuerySchema = z.object({
  format: z.enum(QR_IMAGE_FORMATS).catch("png"),
  size: z
    .string()
    .optional()
    .transform((value): QrImageSize => {
      if (!value) {
        return 512;
      }
      const parsed = Number.parseInt(value, 10);
      if (QR_IMAGE_SIZES.includes(parsed as QrImageSize)) {
        return parsed as QrImageSize;
      }
      return 512;
    }),
  download: z
    .string()
    .optional()
    .transform((value) => value === "1" || value === "true"),
});

export type QrImageQuery = z.output<typeof qrImageQuerySchema>;

export const qrLabelQuerySchema = z.object({
  makine: machineIdSchema.optional().catch(undefined),
  duzen: z.enum(QR_LABEL_LAYOUTS).optional().catch(undefined),
});

export type QrLabelQuery = z.output<typeof qrLabelQuerySchema>;

/**
 * Mevcut bir token'ın kriptografik olarak yeterli uzunlukta ve tahmin edilemez formatta
 * olup olmadığını kontrol eder (eski/demo token tespiti için).
 */
export function isStrongQrToken(token: string): boolean {
  return token.length >= 32 && /^[A-Za-z0-9_-]+$/.test(token) && !token.startsWith("qr-");
}

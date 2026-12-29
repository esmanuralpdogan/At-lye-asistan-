import * as z from "zod";
import { UserRole } from "@/generated/prisma/enums";
import { normalizedEmailSchema, passwordRules } from "@/lib/validation/auth";

export const userRoleSchema = z.enum(
  [UserRole.OPERATOR, UserRole.TECHNICIAN, UserRole.ADMIN],
  {
    error: "Geçerli bir rol seçin.",
  }
);

export const createInvitationSchema = z.object({
  email: normalizedEmailSchema,
  role: userRoleSchema,
});

export const revokeInvitationSchema = z.object({
  invitationId: z
    .string({ error: "Davet kimliği gereklidir." })
    .trim()
    .min(1, { error: "Davet kimliği geçersiz." })
    .max(64, { error: "Davet kimliği geçersiz." }),
});

/**
 * Kullanıcı davet bağlantısının tamamını (`https://.../davet/<token>`) ya da
 * doğrudan ham davet kodunu yapıştırırsa güvenli şekilde ham token'ı ayıklar.
 */
export function extractInvitationToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }
  const match = trimmed.match(/\/davet\/([^/?#\s]+)/i);
  if (match?.[1]) {
    try {
      return decodeURIComponent(match[1]).trim();
    } catch {
      return match[1].trim();
    }
  }
  return trimmed;
}

export const acceptInvitationSchema = z
  .object({
    token: z
      .string({ error: "Davet bağlantısı geçersiz." })
      .transform(extractInvitationToken)
      .pipe(
        z
          .string()
          .min(20, { error: "Davet bağlantısı veya kodu geçersiz ya da eksik." })
          .max(256, { error: "Davet bağlantısı veya kodu geçersiz." })
      ),
    fullName: z
      .string({ error: "Ad soyad gereklidir." })
      .trim()
      .min(2, { error: "Ad soyad en az 2 karakter olmalıdır." })
      .max(100, { error: "Ad soyad en fazla 100 karakter olabilir." }),
    phone: z
      .string()
      .trim()
      .max(20, { error: "Telefon numarası en fazla 20 karakter olabilir." })
      .regex(/^[0-9+\-\s()]*$/, {
        error: "Telefon numarası yalnızca rakam ve telefon karakterleri içerebilir.",
      })
      .optional()
      .or(z.literal("")),
    password: passwordRules,
    confirmPassword: z.string({ error: "Parola tekrarı gereklidir." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    error: "Parolalar birbiriyle eşleşmiyor.",
  });

export const updateUserRoleSchema = z.object({
  userId: z
    .string({ error: "Kullanıcı kimliği gereklidir." })
    .trim()
    .min(1, { error: "Kullanıcı kimliği geçersiz." })
    .max(64, { error: "Kullanıcı kimliği geçersiz." }),
  role: userRoleSchema,
});

export const toggleUserActiveSchema = z.object({
  userId: z
    .string({ error: "Kullanıcı kimliği gereklidir." })
    .trim()
    .min(1, { error: "Kullanıcı kimliği geçersiz." })
    .max(64, { error: "Kullanıcı kimliği geçersiz." }),
  nextIsActive: z.enum(["true", "false"], {
    error: "Geçerli bir hesap durumu seçin.",
  }),
});

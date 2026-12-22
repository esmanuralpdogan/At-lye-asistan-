import * as z from "zod";
import { UserRole } from "@/generated/prisma/enums";
import { passwordRules } from "@/lib/validation/auth";

export const userRoleSchema = z.enum(
  [UserRole.OPERATOR, UserRole.TECHNICIAN, UserRole.ADMIN],
  {
    error: "Geçerli bir rol seçin.",
  }
);

export const createInvitationSchema = z.object({
  email: z
    .email({ error: "Geçerli bir e-posta adresi girin." })
    .trim()
    .toLowerCase()
    .max(254, { error: "E-posta adresi çok uzun." }),
  role: userRoleSchema,
});

export const revokeInvitationSchema = z.object({
  invitationId: z
    .string({ error: "Davet kimliği gereklidir." })
    .trim()
    .min(1, { error: "Davet kimliği geçersiz." })
    .max(64, { error: "Davet kimliği geçersiz." }),
});

export const acceptInvitationSchema = z
  .object({
    token: z
      .string({ error: "Davet bağlantısı geçersiz." })
      .trim()
      .min(20, { error: "Davet bağlantısı geçersiz veya eksik." })
      .max(256, { error: "Davet bağlantısı geçersiz." }),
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

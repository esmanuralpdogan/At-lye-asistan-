import * as z from "zod";

export const normalizedEmailSchema = z
  .string({ error: "Geçerli bir e-posta adresi girin." })
  .trim()
  .toLowerCase()
  .pipe(
    z
      .email({ error: "Geçerli bir e-posta adresi girin." })
      .max(254, { error: "E-posta adresi çok uzun." })
  );

export const passwordRules = z
  .string({ error: "Parola gereklidir." })
  .min(8, { error: "Parola en az 8 karakter olmalıdır." })
  .max(128, { error: "Parola en fazla 128 karakter olabilir." })
  .regex(/[A-Za-zÇĞİÖŞÜçğıöşü]/, { error: "Parola en az bir harf içermelidir." })
  .regex(/[0-9]/, { error: "Parola en az bir rakam içermelidir." });

export const registrationAccountTypeSchema = z.enum(["ADMIN", "TECHNICIAN"], {
  error: "Geçerli bir hesap türü seçin.",
});

export type RegisterTab = "ADMIN" | "TECHNICIAN";
export type TechnicianRegisterMode = "NEW_ACCOUNT" | "INVITE_JOIN";

export function resolveRegisterQueryState(params: {
  rol?: string;
  mod?: string;
}): {
  initialTab: RegisterTab;
  initialTechMode: TechnicianRegisterMode;
} {
  const normalizedRole = params.rol?.trim().toLowerCase();
  const normalizedMode = params.mod?.trim().toLowerCase();

  if (normalizedMode === "davet") {
    return {
      initialTab: "TECHNICIAN",
      initialTechMode: "INVITE_JOIN",
    };
  }

  if (normalizedRole === "teknisyen") {
    return {
      initialTab: "TECHNICIAN",
      initialTechMode: "NEW_ACCOUNT",
    };
  }

  return {
    initialTab: "ADMIN",
    initialTechMode: "NEW_ACCOUNT",
  };
}

export const registerSchema = z
  .object({
    accountType: registrationAccountTypeSchema.optional().default("ADMIN"),
    organizationName: z
      .string({ error: "İşletme adı gereklidir." })
      .trim()
      .min(2, { error: "İşletme adı en az 2 karakter olmalıdır." })
      .max(100, { error: "İşletme adı en fazla 100 karakter olabilir." }),
    sector: z
      .string()
      .trim()
      .max(60, { error: "Sektör bilgisi en fazla 60 karakter olabilir." })
      .optional()
      .or(z.literal("")),
    fullName: z
      .string({ error: "Ad soyad gereklidir." })
      .trim()
      .min(2, { error: "Ad soyad en az 2 karakter olmalıdır." })
      .max(100, { error: "Ad soyad en fazla 100 karakter olabilir." }),
    email: normalizedEmailSchema,
    password: passwordRules,
    confirmPassword: z.string({ error: "Parola tekrarı gereklidir." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    error: "Parolalar birbiriyle eşleşmiyor.",
  });

export const loginSchema = z.object({
  email: normalizedEmailSchema,
  password: z
    .string({ error: "Parola gereklidir." })
    .min(1, { error: "Parolanızı girin." })
    .max(128, { error: "Parola çok uzun." }),
});

export const forgotPasswordSchema = z.object({
  email: normalizedEmailSchema,
});

export const resetPasswordSchema = z
  .object({
    token: z
      .string({ error: "Sıfırlama bağlantısı geçersiz." })
      .trim()
      .min(10, { error: "Sıfırlama bağlantısı geçersiz veya süresi dolmuş." }),
    password: passwordRules,
    confirmPassword: z.string({ error: "Parola tekrarı gereklidir." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    error: "Parolalar birbiriyle eşleşmiyor.",
  });

/**
 * Yalnızca uygulama içi güvenli göreli yollara izin verir (Open Redirect önlemi).
 * Kontrol karakterleri (`\t`, `\r`, `\n`), ters eğik çizgi ve protokol/host geçişlerini reddeder.
 */
export function sanitizeRedirectPath(rawPath: string | null | undefined): string {
  if (!rawPath) {
    return "/panel";
  }
  if (/[\u0000-\u001F\u007F\\]/.test(rawPath)) {
    return "/panel";
  }
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/panel";
  }
  try {
    const parsed = new URL(trimmed, "https://app.invalid");
    if (parsed.origin !== "https://app.invalid") {
      return "/panel";
    }
    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (
      normalized === "/" ||
      normalized === "/panel" ||
      normalized.startsWith("/panel/") ||
      normalized.startsWith("/panel?") ||
      normalized.startsWith("/m/")
    ) {
      return normalized;
    }
    return "/panel";
  } catch {
    return "/panel";
  }
}

export function createOrganizationSlug(name: string): string {
  const turkishMap: Record<string, string> = {
    ç: "c",
    ğ: "g",
    ı: "i",
    ö: "o",
    ş: "s",
    ü: "u",
    Ç: "c",
    Ğ: "g",
    İ: "i",
    I: "i",
    Ö: "o",
    Ş: "s",
    Ü: "u",
  };

  const normalized = name
    .split("")
    .map((ch) => turkishMap[ch] ?? ch)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  return normalized || "atolye";
}

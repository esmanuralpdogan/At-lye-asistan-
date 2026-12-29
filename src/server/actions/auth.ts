"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword } from "better-auth/crypto";
import { UserRole } from "@/generated/prisma/enums";
import {
  createOrganizationSlug,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  sanitizeRedirectPath,
} from "@/lib/validation/auth";
import { resolveCanonicalAppUrl } from "@/server/app-url";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { logger } from "@/server/logger";
import {
  checkPersistentRateLimit,
  getClientIpFromHeaders,
  resetPersistentRateLimitKey,
} from "@/server/rate-limit";

export type AuthActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
};

const GENERIC_LOGIN_ERROR =
  "E-posta adresi veya parola hatalı. Bilgilerinizi kontrol edip tekrar deneyin.";
const RATE_LIMIT_ERROR = "Çok fazla deneme yaptınız. Lütfen birkaç dakika bekleyip tekrar deneyin.";

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function generateUniqueSlug(organizationName: string): Promise<string> {
  const baseSlug = createOrganizationSlug(organizationName);
  const existing = await db.organization.findUnique({
    where: { slug: baseSlug },
    select: { id: true },
  });

  if (!existing) {
    return baseSlug;
  }

  const suffix = randomBytes(3).toString("hex");
  return `${baseSlug}-${suffix}`;
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const rawValues = {
    accountType: getStringField(formData, "accountType") || "ADMIN",
    organizationName: getStringField(formData, "organizationName"),
    sector: getStringField(formData, "sector"),
    fullName: getStringField(formData, "fullName"),
    email: getStringField(formData, "email"),
  };

  const requestHeaders = await headers();
  const clientIp = getClientIpFromHeaders(requestHeaders);
  const rateCheck = await checkPersistentRateLimit(`register:${clientIp}`, {
    max: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: RATE_LIMIT_ERROR,
      values: rawValues,
    };
  }

  const parsed = registerSchema.safeParse({
    ...rawValues,
    password: getStringField(formData, "password"),
    confirmPassword: getStringField(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formdaki eksik veya hatalı alanları kontrol edin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: rawValues,
    };
  }

  const { accountType, organizationName, sector, fullName, email, password } = parsed.data;
  const createdRole =
    accountType === "TECHNICIAN" ? UserRole.TECHNICIAN : UserRole.ADMIN;

  try {
    const existingUser = await db.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return {
        status: "error",
        message:
          "Bu bilgilerle hesap oluşturulamadı. Bilgilerinizi kontrol edip tekrar deneyin veya giriş yapın.",
        values: rawValues,
      };
    }

    const [slug, hashedPassword] = await Promise.all([
      generateUniqueSlug(organizationName),
      hashPassword(password),
    ]);

    await db.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: organizationName,
          slug,
          sector: sector || null,
          isActive: true,
        },
      });

      const user = await tx.user.create({
        data: {
          organizationId: organization.id,
          fullName,
          email,
          role: createdRole,
          isActive: true,
          emailVerified: false,
        },
      });

      await tx.account.create({
        data: {
          userId: user.id,
          providerId: "credential",
          accountId: user.id,
          password: hashedPassword,
        },
      });
    });

    await auth.api.signInEmail({
      body: { email, password },
      headers: requestHeaders,
    });
  } catch (error) {
    logger.error("auth.register_failed", { error });
    return {
      status: "error",
      message: "Kayıt işlemi tamamlanamadı. Lütfen bilgilerinizi kontrol edip tekrar deneyin.",
      values: rawValues,
    };
  }

  redirect(createdRole === UserRole.TECHNICIAN ? "/panel/islerim" : "/panel");
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const emailRaw = getStringField(formData, "email");
  const nextRaw = getStringField(formData, "next");
  const hasExplicitNext = nextRaw.trim().length > 0;
  const safeNext = sanitizeRedirectPath(nextRaw);

  const requestHeaders = await headers();
  const clientIp = getClientIpFromHeaders(requestHeaders);

  const ipLimit = await checkPersistentRateLimit(`login:ip:${clientIp}`, {
    max: 15,
    windowMs: 15 * 60 * 1000,
  });

  if (!ipLimit.allowed) {
    return {
      status: "error",
      message: RATE_LIMIT_ERROR,
      values: { email: emailRaw },
    };
  }

  const parsed = loginSchema.safeParse({
    email: emailRaw,
    password: getStringField(formData, "password"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen geçerli bir e-posta adresi ve parola girin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: { email: emailRaw },
    };
  }

  const { email, password } = parsed.data;
  const emailOnlyLimitKey = `login:email:${email}`;
  const emailLimitKey = `login:account:${clientIp}:${email}`;
  const [accountLimit, emailOnlyLimit] = await Promise.all([
    checkPersistentRateLimit(emailLimitKey, {
      max: 5,
      windowMs: 15 * 60 * 1000,
    }),
    checkPersistentRateLimit(emailOnlyLimitKey, {
      max: 10,
      windowMs: 15 * 60 * 1000,
    }),
  ]);

  if (!accountLimit.allowed || !emailOnlyLimit.allowed) {
    return {
      status: "error",
      message: RATE_LIMIT_ERROR,
      values: { email },
    };
  }

  let loggedInRole: UserRole = UserRole.OPERATOR;
  try {
    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        role: true,
        isActive: true,
        organization: { select: { isActive: true } },
      },
    });

    if (!user || !user.isActive || !user.organization.isActive) {
      // Zamanlama yan kanalını (timing oracle) azaltmak için sahte parola hash doğrulaması çalıştır
      await hashPassword(password).catch(() => {});
      return {
        status: "error",
        message: GENERIC_LOGIN_ERROR,
        values: { email },
      };
    }

    loggedInRole = user.role;

    await auth.api.signInEmail({
      body: { email, password },
      headers: requestHeaders,
    });

    await Promise.all([
      resetPersistentRateLimitKey(emailLimitKey),
      resetPersistentRateLimitKey(emailOnlyLimitKey),
    ]);

    await db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
  } catch (error) {
    const status =
      (error as { statusCode?: number; status?: number } | null)?.statusCode ??
      (error as { status?: number } | null)?.status;

    if (status === 429) {
      return {
        status: "error",
        message: RATE_LIMIT_ERROR,
        values: { email },
      };
    }

    return {
      status: "error",
      message: GENERIC_LOGIN_ERROR,
      values: { email },
    };
  }

  const defaultDestination =
    loggedInRole === UserRole.TECHNICIAN ? "/panel/islerim" : "/panel";
  redirect(hasExplicitNext ? safeNext : defaultDestination);
}

export async function logoutAction(): Promise<void> {
  const requestHeaders = await headers();
  const clientIp = getClientIpFromHeaders(requestHeaders);
  await checkPersistentRateLimit(`logout:${clientIp}`, {
    max: 60,
    windowMs: 15 * 60 * 1000,
  });

  try {
    await auth.api.signOut({
      headers: requestHeaders,
    });
  } catch {
    // Oturum zaten geçersiz olsa dahi kullanıcı giriş ekranına yönlendirilir.
  }

  redirect("/giris");
}

export async function forgotPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const emailRaw = getStringField(formData, "email");
  const requestHeaders = await headers();
  const clientIp = getClientIpFromHeaders(requestHeaders);

  const rateCheck = await checkPersistentRateLimit(`forgot-password:${clientIp}`, {
    max: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: RATE_LIMIT_ERROR,
      values: { email: emailRaw },
    };
  }

  const parsed = forgotPasswordSchema.safeParse({ email: emailRaw });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen geçerli bir e-posta adresi girin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: { email: emailRaw },
    };
  }

  const appUrl = resolveCanonicalAppUrl();

  try {
    await auth.api.requestPasswordReset({
      body: {
        email: parsed.data.email,
        redirectTo: `${appUrl}/sifre-sifirla`,
      },
      headers: requestHeaders,
    });
  } catch {
    // E-posta varlığı bilgisini sızdırmamak için kullanıcıya her zaman aynı başarı mesajı döner.
  }

  return {
    status: "success",
    message:
      "Eğer bu e-posta adresi sistemimizde kayıtlıysa, parola sıfırlama bağlantısı gönderildi. Lütfen gelen kutunuzu kontrol edin.",
  };
}

export async function resetPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const requestHeaders = await headers();
  const clientIp = getClientIpFromHeaders(requestHeaders);

  const rateCheck = await checkPersistentRateLimit(`reset-password:${clientIp}`, {
    max: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: RATE_LIMIT_ERROR,
    };
  }

  const parsed = resetPasswordSchema.safeParse({
    token: getStringField(formData, "token"),
    password: getStringField(formData, "password"),
    confirmPassword: getStringField(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen yeni parolanızı kurallara uygun şekilde girin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await auth.api.resetPassword({
      body: {
        token: parsed.data.token,
        newPassword: parsed.data.password,
      },
      headers: requestHeaders,
    });
  } catch {
    return {
      status: "error",
      message:
        "Parola sıfırlama bağlantısı geçersiz veya süresi dolmuş. Lütfen yeni bir bağlantı isteyin.",
    };
  }

  redirect("/giris?reset=success");
}

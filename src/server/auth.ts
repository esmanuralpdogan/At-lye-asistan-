import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/server/db";
import { sendPasswordResetEmail } from "@/server/email";
import { logger } from "@/server/logger";

const isProduction = process.env.NODE_ENV === "production";
const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
const rawAppUrl =
  process.env.APP_URL?.trim() ||
  (process.env.VERCEL === "1" && process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
    : process.env.VERCEL === "1" && process.env.VERCEL_URL?.trim()
      ? `https://${process.env.VERCEL_URL.trim()}`
      : "http://localhost:3000");
const appUrl = rawAppUrl.replace(/\/+$/, "");
const useSecureCookies = isProduction && appUrl.startsWith("https://");

function getTrustedOrigins(): string[] {
  const origins = new Set<string>();
  try {
    origins.add(new URL(appUrl).origin);
  } catch {
    origins.add("http://localhost:3000");
  }
  return Array.from(origins);
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET ?? process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    if (isProduction && !isBuildPhase) {
      throw new Error("AUTH_SECRET ortam değişkeni en az 32 karakter olmalıdır.");
    }
    // Geliştirme veya statik derleme (phase-production-build) aşamasında yedek değer;
    // çalışma zamanında src/instrumentation.ts ve yukarıdaki kontrol fail-fast zorlar.
    return "dev-only-insecure-secret-replace-in-env-32chars";
  }
  return secret;
}

async function deliverPasswordResetLink(email: string, resetUrl: string): Promise<void> {
  const result = await sendPasswordResetEmail(email, resetUrl);
  if (!result.delivered) {
    // Hassas sıfırlama token'ı ve e-posta adresi hiçbir zaman loglanmaz.
    logger.warn("auth.password_reset_email_failed", {
      provider: result.provider,
      reason: result.error,
    });
  }
}

export const auth = betterAuth({
  appName: "Atölye Asistanı",
  baseURL: appUrl,
  trustedOrigins: getTrustedOrigins(),
  secret: getAuthSecret(),
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  user: {
    fields: {
      name: "fullName",
    },
    additionalFields: {
      organizationId: {
        type: "string",
        required: true,
        input: false,
      },
      role: {
        type: "string",
        required: true,
        defaultValue: "OPERATOR",
        input: false,
      },
      isActive: {
        type: "boolean",
        required: true,
        defaultValue: true,
        input: false,
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 60,
    sendResetPassword: async ({ user, url }) => {
      await deliverPasswordResetLink(user.email, url);
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60,
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": {
        window: 15 * 60,
        max: 10,
      },
      "/request-password-reset": {
        window: 15 * 60,
        max: 5,
      },
      "/reset-password": {
        window: 15 * 60,
        max: 5,
      },
    },
  },
  advanced: {
    useSecureCookies,
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: useSecureCookies,
      path: "/",
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/server/db";

const isProduction = process.env.NODE_ENV === "production";
const appUrl = process.env.APP_URL ?? "http://localhost:3000";

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET ?? process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    if (isProduction) {
      throw new Error("AUTH_SECRET ortam değişkeni en az 32 karakter olmalıdır.");
    }
    // Geliştirme/derleme sırasında AUTH_SECRET tanımlı değilse yalnızca yerel fallback
    return "dev-only-insecure-secret-replace-in-env-32chars";
  }
  return secret;
}

async function deliverPasswordResetLink(email: string, resetUrl: string): Promise<void> {
  // Faz 13'te Resend/SMTP entegrasyonu eklendiğinde e-posta doğrudan buradan gönderilecektir.
  if (process.env.NODE_ENV === "development") {
    const previewPath = path.join(process.cwd(), ".next", "dev-password-reset.json");
    await mkdir(path.dirname(previewPath), { recursive: true });
    await writeFile(
      previewPath,
      JSON.stringify(
        {
          email,
          resetUrl,
          createdAt: new Date().toISOString(),
        },
        null,
        2
      ),
      "utf8"
    );
    console.info(
      "[DEV] Parola sıfırlama bağlantısı .next/dev-password-reset.json dosyasına yazıldı."
    );
    return;
  }

  // Canlı ortamda e-posta sağlayıcısı yapılandırılmadıysa hassas token loglanmaz.
  console.warn("Parola sıfırlama e-posta sağlayıcısı henüz yapılandırılmadı (Faz 13).");
}

export const auth = betterAuth({
  appName: "Atölye Asistanı",
  baseURL: appUrl,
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
    useSecureCookies: isProduction,
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      path: "/",
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;

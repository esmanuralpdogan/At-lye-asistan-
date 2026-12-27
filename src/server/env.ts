import { z } from "zod";
import type { LogLevel } from "@/server/logger";

/**
 * Göreli veya mutlak yükleme dizini yolunu Node `fs/path` bağımlılığı olmadan
 * normalize ederek herkese açık `public/` dizini altında olup olmadığını kontrol eder.
 */
function isPublicDirectoryPath(rawDir: string): boolean {
  const normalized = rawDir.replace(/\\/g, "/").trim();
  const segments: string[] = [];
  for (const part of normalized.split("/")) {
    if (!part || part === ".") {
      continue;
    }
    if (part === "..") {
      if (segments.length > 0) {
        segments.pop();
      }
      continue;
    }
    segments.push(part.toLowerCase());
  }

  if (segments.length === 0) {
    return false;
  }

  // Göreli yol "public" veya "public/..." ise ya da mutlak yol ".../public" / ".../public/..." içeriyorsa reddet
  if (segments[0] === "public") {
    return true;
  }
  return segments.includes("public");
}

const DEV_FALLBACK_AUTH_SECRET = "dev-only-insecure-secret-replace-in-env-32chars";
const FORBIDDEN_PROD_SECRET_FRAGMENTS = [
  "dev-only-insecure-secret",
  "change-me",
  "changeme",
  "guclu_parola",
  "replace-in-env",
] as const;

const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value !== "string") {
    return value;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

const optionalTrimmedString = z.preprocess(emptyToUndefined, z.string().optional());

const httpUrlSchema = z
  .string()
  .trim()
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "APP_URL geçerli bir http:// veya https:// adresi olmalıdır.");

const postgresUrlSchema = z
  .string()
  .trim()
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "postgres:" || parsed.protocol === "postgresql:";
    } catch {
      return false;
    }
  }, "DATABASE_URL geçerli bir postgresql:// bağlantı adresi olmalıdır.");

const rawServerEnvSchema = z
  .object({
    NODE_ENV: z
      .preprocess(
        emptyToUndefined,
        z.enum(["development", "test", "production"]).optional()
      )
      .default("development"),
    APP_URL: z.preprocess(emptyToUndefined, httpUrlSchema.optional()),
    DATABASE_URL: z.preprocess(
      emptyToUndefined,
      postgresUrlSchema.optional()
    ),
    AUTH_SECRET: optionalTrimmedString,
    BETTER_AUTH_SECRET: optionalTrimmedString,
    STORAGE_DRIVER: z.preprocess(
      (value) => (typeof value === "string" ? emptyToUndefined(value.toLowerCase()) : value),
      z.enum(["local", "database"]).optional()
    ),
    UPLOAD_DIR: optionalTrimmedString,
    ANTHROPIC_API_KEY: optionalTrimmedString,
    CLAUDE_MODEL: z
      .preprocess(emptyToUndefined, z.string().min(3).max(120).optional())
      .default("claude-sonnet-5-5"),
    AI_DAILY_LIMIT_PER_USER: z
      .preprocess(
        emptyToUndefined,
        z.coerce
          .number()
          .int("AI_DAILY_LIMIT_PER_USER tam sayı olmalıdır.")
          .min(1, "AI_DAILY_LIMIT_PER_USER en az 1 olmalıdır.")
          .max(500, "AI_DAILY_LIMIT_PER_USER en fazla 500 olabilir.")
          .optional()
      )
      .default(20),
    RESEND_API_KEY: optionalTrimmedString,
    EMAIL_FROM: optionalTrimmedString,
    CRON_SECRET: optionalTrimmedString,
    LOG_LEVEL: z.preprocess(
      (value) => (typeof value === "string" ? emptyToUndefined(value.toLowerCase()) : value),
      z.enum(["debug", "info", "warn", "error"]).optional()
    ),
  })
  .superRefine((data, ctx) => {
    const isProduction = data.NODE_ENV === "production";

    if (!data.DATABASE_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "DATABASE_URL ortam değişkeni zorunludur.",
      });
    }

    if (isProduction && !data.APP_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["APP_URL"],
        message: "Üretim ortamında APP_URL zorunludur (ör. https://alanadiniz.com).",
      });
    }

    const effectiveSecret = data.AUTH_SECRET ?? data.BETTER_AUTH_SECRET;
    if (isProduction) {
      if (!effectiveSecret || effectiveSecret.length < 32) {
        ctx.addIssue({
          code: "custom",
          path: ["AUTH_SECRET"],
          message:
            "Üretim ortamında AUTH_SECRET en az 32 karakterlik rastgele bir değer olmalıdır.",
        });
      } else {
        const lowerSecret = effectiveSecret.toLowerCase();
        if (
          FORBIDDEN_PROD_SECRET_FRAGMENTS.some((fragment) =>
            lowerSecret.includes(fragment)
          )
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["AUTH_SECRET"],
            message: "Üretim ortamında varsayılan veya örnek AUTH_SECRET kullanılamaz.",
          });
        }
      }
    } else if (effectiveSecret && effectiveSecret.length < 32) {
      ctx.addIssue({
        code: "custom",
        path: ["AUTH_SECRET"],
        message: "AUTH_SECRET tanımlandığında en az 32 karakter olmalıdır.",
      });
    }

    if (data.UPLOAD_DIR && isPublicDirectoryPath(data.UPLOAD_DIR)) {
      ctx.addIssue({
        code: "custom",
        path: ["UPLOAD_DIR"],
        message: "UPLOAD_DIR herkese açık public/ dizini içinde olamaz.",
      });
    }

    if (data.ANTHROPIC_API_KEY && data.ANTHROPIC_API_KEY.length < 10) {
      ctx.addIssue({
        code: "custom",
        path: ["ANTHROPIC_API_KEY"],
        message: "ANTHROPIC_API_KEY geçerli uzunlukta olmalıdır.",
      });
    }

    if (data.RESEND_API_KEY && data.RESEND_API_KEY.length < 8) {
      ctx.addIssue({
        code: "custom",
        path: ["RESEND_API_KEY"],
        message: "RESEND_API_KEY geçerli uzunlukta olmalıdır.",
      });
    }

    if (data.RESEND_API_KEY && !data.EMAIL_FROM) {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_FROM"],
        message: "RESEND_API_KEY tanımlandığında EMAIL_FROM zorunludur.",
      });
    }

    if (data.EMAIL_FROM && !data.EMAIL_FROM.includes("@")) {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_FROM"],
        message: "EMAIL_FROM geçerli bir gönderici e-posta adresi içermelidir.",
      });
    }

    if (data.CRON_SECRET && data.CRON_SECRET.length < 32) {
      ctx.addIssue({
        code: "custom",
        path: ["CRON_SECRET"],
        message: "CRON_SECRET tanımlandığında en az 32 karakter olmalıdır.",
      });
    }
  });

export type StorageDriver = "local" | "database";

export type ServerEnv = {
  NODE_ENV: "development" | "test" | "production";
  APP_URL: string;
  DATABASE_URL: string;
  AUTH_SECRET: string;
  STORAGE_DRIVER: StorageDriver;
  UPLOAD_DIR: string | undefined;
  ANTHROPIC_API_KEY: string | undefined;
  CLAUDE_MODEL: string;
  AI_DAILY_LIMIT_PER_USER: number;
  RESEND_API_KEY: string | undefined;
  EMAIL_FROM: string | undefined;
  CRON_SECRET: string | undefined;
  LOG_LEVEL: LogLevel;
};

export type EnvValidationIssue = {
  variable: string;
  message: string;
};

export class EnvValidationError extends Error {
  readonly issues: ReadonlyArray<EnvValidationIssue>;

  constructor(issues: ReadonlyArray<EnvValidationIssue>) {
    const summary = issues
      .map((item) => `- ${item.variable}: ${item.message}`)
      .join("\n");
    super(`Ortam değişkeni doğrulaması başarısız oldu:\n${summary}`);
    this.name = "EnvValidationError";
    this.issues = issues;
  }
}

/**
 * Tüm sunucu ortam değişkenlerini Zod ile doğrular.
 * Hata mesajlarına hiçbir zaman gerçek gizli değerler yazılmaz.
 */
export function validateEnv(
  rawEnv: Record<string, string | undefined> = process.env
): ServerEnv {
  const effectiveRawEnv: Record<string, string | undefined> = {
    ...rawEnv,
    DATABASE_URL:
      rawEnv.DATABASE_URL?.trim() ||
      rawEnv.POSTGRES_PRISMA_URL?.trim() ||
      rawEnv.POSTGRES_URL?.trim() ||
      undefined,
    APP_URL:
      rawEnv.APP_URL?.trim() ||
      (rawEnv.VERCEL === "1" && rawEnv.VERCEL_PROJECT_PRODUCTION_URL?.trim()
        ? `https://${rawEnv.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
        : undefined),
  };

  const parsed = rawServerEnvSchema.safeParse(effectiveRawEnv);

  if (!parsed.success) {
    const issues: EnvValidationIssue[] = parsed.error.issues.map((issue) => ({
      variable: issue.path.length > 0 ? String(issue.path[0]) : "ENV",
      message: issue.message,
    }));
    throw new EnvValidationError(issues);
  }

  const data = parsed.data;
  const appUrl = (data.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const authSecret =
    data.AUTH_SECRET ?? data.BETTER_AUTH_SECRET ?? DEV_FALLBACK_AUTH_SECRET;
  const defaultLogLevel: LogLevel =
    data.NODE_ENV === "production"
      ? "info"
      : data.NODE_ENV === "test"
        ? "error"
        : "debug";
  const defaultStorageDriver: StorageDriver =
    rawEnv.VERCEL === "1" ? "database" : "local";

  return {
    NODE_ENV: data.NODE_ENV,
    APP_URL: appUrl,
    DATABASE_URL: data.DATABASE_URL!,
    AUTH_SECRET: authSecret,
    STORAGE_DRIVER: data.STORAGE_DRIVER ?? defaultStorageDriver,
    UPLOAD_DIR: data.UPLOAD_DIR,
    ANTHROPIC_API_KEY: data.ANTHROPIC_API_KEY,
    CLAUDE_MODEL: data.CLAUDE_MODEL,
    AI_DAILY_LIMIT_PER_USER: data.AI_DAILY_LIMIT_PER_USER,
    RESEND_API_KEY: data.RESEND_API_KEY,
    EMAIL_FROM: data.EMAIL_FROM,
    CRON_SECRET: data.CRON_SECRET,
    LOG_LEVEL: data.LOG_LEVEL ?? defaultLogLevel,
  };
}

let cachedServerEnv: ServerEnv | null = null;

/**
 * Uygulama açılışında ortam değişkenlerini bir kez doğrular ve önbelleğe alır.
 */
export function validateStartupEnv(): ServerEnv {
  cachedServerEnv = validateEnv(process.env);
  return cachedServerEnv;
}

/**
 * Doğrulanmış sunucu ortam değişkenlerini döner.
 */
export function getServerEnv(): ServerEnv {
  if (!cachedServerEnv) {
    cachedServerEnv = validateEnv(process.env);
  }
  return cachedServerEnv;
}

/**
 * Üretimde dikkat gerektiren isteğe bağlı yapılandırma uyarılarını (gizli değer sızdırmadan) döner.
 */
export function getProductionConfigWarnings(env: ServerEnv): string[] {
  if (env.NODE_ENV !== "production") {
    return [];
  }

  const warnings: string[] = [];
  const parsedAppUrl = new URL(env.APP_URL);
  const isLocalhost =
    parsedAppUrl.hostname === "localhost" ||
    parsedAppUrl.hostname === "127.0.0.1" ||
    parsedAppUrl.hostname === "::1";

  if (parsedAppUrl.protocol !== "https:") {
    warnings.push(
      isLocalhost
        ? "APP_URL yerel HTTP adresi olarak ayarlı; canlı yayında HTTPS (https://...) kullanın."
        : "APP_URL üretimde HTTPS kullanmıyor; Secure çerez ve HSTS için https:// kullanın."
    );
  }

  if (process.env.VERCEL === "1") {
    try {
      const parsedDbUrl = new URL(env.DATABASE_URL);
      if (
        parsedDbUrl.hostname === "localhost" ||
        parsedDbUrl.hostname === "127.0.0.1" ||
        parsedDbUrl.hostname === "::1"
      ) {
        warnings.push(
          "Vercel ortamında DATABASE_URL localhost gösteriyor; yönetilen PostgreSQL (Neon/Supabase) bağlantı adresi girin."
        );
      }
    } catch {
      // Zod aşamasında doğrulanmıştır
    }
  }

  if (!env.ANTHROPIC_API_KEY) {
    warnings.push(
      "ANTHROPIC_API_KEY tanımlı değil; yapay zekâ arıza analizi devre dışı çalışacaktır."
    );
  }

  if (!env.RESEND_API_KEY) {
    warnings.push(
      "RESEND_API_KEY tanımlı değil; e-posta bildirimleri ve parola sıfırlama e-postaları gönderilmeyecektir."
    );
  }

  if (!env.CRON_SECRET) {
    warnings.push(
      "CRON_SECRET tanımlı değil; günlük bakım hatırlatma zamanlanmış görev uç noktası kapalı (503) kalacaktır."
    );
  }

  return warnings;
}

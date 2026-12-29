import { describe, expect, it } from "vitest";
import {
  EnvValidationError,
  getProductionConfigWarnings,
  validateEnv,
} from "@/server/env";
import {
  redactSensitiveData,
  redactSensitiveString,
  sanitizeUrlPath,
  serializeSafeError,
} from "@/server/logger";
import { sanitizeRedirectPath } from "@/lib/validation/auth";
import { resolveCanonicalAppUrl } from "@/server/app-url";
import { getClientIpFromHeaders } from "@/server/rate-limit";
import {
  getActiveStorageDriver,
  readFaultMediaBuffer,
  StorageSecurityError,
} from "@/server/storage";

const VALID_DEV_ENV = {
  NODE_ENV: "development",
  DATABASE_URL: "postgresql://atolye_user:testpass@localhost:5432/atolye_asistani?schema=public",
};

const VALID_PROD_ENV = {
  NODE_ENV: "production",
  APP_URL: "https://atolye.ornek.com",
  DATABASE_URL: "postgresql://atolye_user:strongpass@localhost:5432/atolye_asistani?schema=public",
  AUTH_SECRET: "a8f5f167f44f4964e6c998dee827110c9a8f5f167f44f",
  ANTHROPIC_API_KEY: "sk-ant-api03-test-valid-placeholder-key",
  CLAUDE_MODEL: "claude-sonnet-5-5",
  AI_DAILY_LIMIT_PER_USER: "25",
  RESEND_API_KEY: "re_test_valid_placeholder_key",
  EMAIL_FROM: "Atölye Asistanı <bildirim@atolye.ornek.com>",
  CRON_SECRET: "c9b8a7d6e5f403928172635445362718c9b8a7d6e5f4",
  LOG_LEVEL: "info",
};

describe("Ortam değişkeni Zod doğrulaması (src/server/env.ts)", () => {
  it("geçerli geliştirme ve üretim yapılandırmalarını doğrular", () => {
    const dev = validateEnv(VALID_DEV_ENV);
    expect(dev.NODE_ENV).toBe("development");
    expect(dev.APP_URL).toBe("http://localhost:3000");
    expect(dev.AI_DAILY_LIMIT_PER_USER).toBe(20);
    expect(dev.LOG_LEVEL).toBe("debug");

    const prod = validateEnv(VALID_PROD_ENV);
    expect(prod.NODE_ENV).toBe("production");
    expect(prod.APP_URL).toBe("https://atolye.ornek.com");
    expect(prod.AI_DAILY_LIMIT_PER_USER).toBe(25);
    expect(prod.LOG_LEVEL).toBe("info");
    expect(getProductionConfigWarnings(prod)).toEqual([]);
  });

  it("DATABASE_URL eksik veya geçersizse reddeder ve gerçek bağlantı dizesini hataya yazmaz", () => {
    expect(() => validateEnv({ NODE_ENV: "development" })).toThrow(EnvValidationError);

    const badUrl = "mysql://secretuser:SuperSecret123@db.internal/app";
    try {
      validateEnv({ NODE_ENV: "development", DATABASE_URL: badUrl });
      expect.unreachable("EnvValidationError bekleniyordu");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      const err = error as EnvValidationError;
      expect(err.issues.some((i) => i.variable === "DATABASE_URL")).toBe(true);
      expect(err.message).not.toContain("SuperSecret123");
      expect(err.message).not.toContain("secretuser");
    }
  });

  it("üretimde eksik/kısa/örnek AUTH_SECRET ve eksik APP_URL değerlerini reddeder", () => {
    try {
      validateEnv({
        NODE_ENV: "production",
        DATABASE_URL: VALID_PROD_ENV.DATABASE_URL,
        AUTH_SECRET: "dev-only-insecure-secret-replace-in-env-32chars",
      });
      expect.unreachable("EnvValidationError bekleniyordu");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      const err = error as EnvValidationError;
      const vars = err.issues.map((i) => i.variable);
      expect(vars).toContain("APP_URL");
      expect(vars).toContain("AUTH_SECRET");
    }
  });

  it("UPLOAD_DIR public/ altındaysa, RESEND_API_KEY yanında EMAIL_FROM yoksa veya CRON_SECRET kısaysa reddeder", () => {
    try {
      validateEnv({
        ...VALID_PROD_ENV,
        UPLOAD_DIR: "./public/uploads",
        EMAIL_FROM: "",
        CRON_SECRET: "too-short-secret",
        AI_DAILY_LIMIT_PER_USER: "9999",
      });
      expect.unreachable("EnvValidationError bekleniyordu");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      const err = error as EnvValidationError;
      const vars = err.issues.map((i) => i.variable);
      expect(vars).toContain("UPLOAD_DIR");
      expect(vars).toContain("EMAIL_FROM");
      expect(vars).toContain("CRON_SECRET");
      expect(vars).toContain("AI_DAILY_LIMIT_PER_USER");
      expect(err.message).not.toContain("too-short-secret");
    }
  });

  it("üretimde isteğe bağlı anahtarlar veya HTTPS eksikse uyarı listesi döner", () => {
    const prodLocal = validateEnv({
      NODE_ENV: "production",
      APP_URL: "http://localhost:3000",
      DATABASE_URL: VALID_PROD_ENV.DATABASE_URL,
      AUTH_SECRET: VALID_PROD_ENV.AUTH_SECRET,
    });

    const warnings = getProductionConfigWarnings(prodLocal);
    expect(warnings.length).toBe(4);
    expect(warnings.some((w) => w.includes("HTTPS"))).toBe(true);
    expect(warnings.some((w) => w.includes("CRON_SECRET"))).toBe(true);
  });

  it("STORAGE_DRIVER değerini doğrular ve Vercel ortamında otomatik database seçer", () => {
    const localDefault = validateEnv(VALID_DEV_ENV);
    expect(localDefault.STORAGE_DRIVER).toBe("local");

    const vercelAuto = validateEnv({
      ...VALID_PROD_ENV,
      VERCEL: "1",
    });
    expect(vercelAuto.STORAGE_DRIVER).toBe("database");

    const explicitLocalOnVercel = validateEnv({
      ...VALID_PROD_ENV,
      VERCEL: "1",
      STORAGE_DRIVER: "local",
    });
    expect(explicitLocalOnVercel.STORAGE_DRIVER).toBe("local");

    expect(() =>
      validateEnv({
        ...VALID_PROD_ENV,
        STORAGE_DRIVER: "s3-invalid",
      })
    ).toThrow(EnvValidationError);
  });

  it("Vercel ortamında POSTGRES_PRISMA_URL ve VERCEL_PROJECT_PRODUCTION_URL yedeklerini çözümler", () => {
    const resolved = validateEnv({
      NODE_ENV: "production",
      VERCEL: "1",
      VERCEL_PROJECT_PRODUCTION_URL: "atolye-asistani.vercel.app",
      POSTGRES_PRISMA_URL:
        "postgresql://neon_user:strongpass@ep-demo.eu-central-1.aws.neon.tech/atolye_asistani?sslmode=require",
      AUTH_SECRET: VALID_PROD_ENV.AUTH_SECRET,
    });

    expect(resolved.APP_URL).toBe("https://atolye-asistani.vercel.app");
    expect(resolved.DATABASE_URL).toContain("neon.tech");
    expect(resolved.STORAGE_DRIVER).toBe("database");
  });
});

describe("Sunucusuz ve yerel medya depolama sürücüsü (src/server/storage.ts)", () => {
  it("VERCEL=1 ortamında otomatik database, yerel ortamda local sürücüsünü seçer", () => {
    expect(getActiveStorageDriver({})).toBe("local");
    expect(getActiveStorageDriver({ VERCEL: "1" })).toBe("database");
    expect(getActiveStorageDriver({ STORAGE_DRIVER: "database" })).toBe("database");
    expect(getActiveStorageDriver({ VERCEL: "1", STORAGE_DRIVER: "local" })).toBe("local");
  });

  it("readFaultMediaBuffer veritabanı baytlarını okur ve kiracı/anahtar doğrulamasını korur", async () => {
    const sampleBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46]);
    const validKey = "org_12345678/12345678-1234-1234-1234-1234567890ab.webp";

    const buf = await readFaultMediaBuffer({
      binaryData: sampleBytes,
      storageKey: validKey,
      organizationId: "org_12345678",
    });
    expect(buf).not.toBeNull();
    expect(Array.from(buf!)).toEqual([0x52, 0x49, 0x46, 0x46]);

    await expect(
      readFaultMediaBuffer({
        binaryData: sampleBytes,
        storageKey: validKey,
        organizationId: "org_baska_firma",
      })
    ).rejects.toThrow(StorageSecurityError);
  });
});

describe("Üretim log düzeni ve hassas veri maskeleme (src/server/logger.ts)", () => {
  it("metin içindeki DB URL, Bearer token, API anahtarı, e-posta ve sorgu token'larını maskeler", () => {
    const raw =
      "Hata: postgresql://admin:GizliSifre99@10.0.0.5:5432/prod Bearer eyJhbGciOiJIUzI1NiJ9 sk-ant-api03-secret123456789 re_live_1234567890 ali.veli@firma.com /sifre-sifirla?token=abc987xyz";
    const redacted = redactSensitiveString(raw);

    expect(redacted).not.toContain("GizliSifre99");
    expect(redacted).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(redacted).not.toContain("sk-ant-api03-secret123456789");
    expect(redacted).not.toContain("re_live_1234567890");
    expect(redacted).not.toContain("ali.veli@firma.com");
    expect(redacted).not.toContain("abc987xyz");
    expect(redacted).toContain("[REDACTED_DB_URL]");
    expect(redacted).toContain("Bearer [REDACTED]");
    expect(redacted).toContain("[REDACTED_EMAIL]");
  });

  it("nesne içindeki hassas anahtarları özyinelemeli olarak [REDACTED] yapar", () => {
    const result = redactSensitiveData({
      event: "auth_attempt",
      password: "MyPassword123!",
      userEmail: "usta@atolye.com",
      nested: {
        authorization: "Bearer secret-token",
        inviteUrl: "https://atolye.ornek.com/davet/gizliToken",
        safeCount: 3,
      },
    }) as Record<string, unknown>;

    expect(result.event).toBe("auth_attempt");
    expect(result.password).toBe("[REDACTED]");
    expect(result.userEmail).toBe("[REDACTED]");
    const nested = result.nested as Record<string, unknown>;
    expect(nested.authorization).toBe("[REDACTED]");
    expect(nested.inviteUrl).toBe("[REDACTED]");
    expect(nested.safeCount).toBe(3);
  });

  it("URL yollarındaki sorgu dizelerini ve davet/QR token segmentlerini maskeler", () => {
    expect(sanitizeUrlPath("/davet/superSecretInviteToken?ref=mail")).toBe("/davet/[REDACTED]");
    expect(sanitizeUrlPath("/m/qrTokenValue123456?scan=1")).toBe("/m/[REDACTED]");
    expect(sanitizeUrlPath("/sifre-sifirla?token=secret123")).toBe("/sifre-sifirla");
    expect(sanitizeUrlPath("/panel/arizalar/clx123")).toBe("/panel/arizalar/clx123");
  });

  it("serializeSafeError yalnızca güvenli alanları döndürür ve gizli bilgileri sızdırmaz", () => {
    const err = Object.assign(
      new Error("Failed for postgresql://u:p@host/db user@example.com"),
      { code: "P2002", digest: "DIGEST_12345" }
    );
    const serialized = serializeSafeError(err);

    expect(serialized.name).toBe("Error");
    expect(serialized.code).toBe("P2002");
    expect(serialized.digest).toBe("DIGEST_12345");
    const asJson = JSON.stringify(serialized);
    expect(asJson).not.toContain("postgresql://u:p@host/db");
    expect(asJson).not.toContain("user@example.com");
  });

  it("tam URL içindeki /davet/ ve /m/ token segmentlerini de maskeler", () => {
    const scrubbed = redactSensitiveString(
      "Bağlantı: https://atolye.ornek.com/davet/gizliDavetToken123 ve https://atolye.ornek.com/m/qrSecretToken456"
    );
    expect(scrubbed).not.toContain("gizliDavetToken123");
    expect(scrubbed).not.toContain("qrSecretToken456");
    expect(scrubbed).toContain("/davet/[REDACTED]");
    expect(scrubbed).toContain("/m/[REDACTED]");
  });
});

describe("Güvenlik sertleştirmeleri (redirect, IP, kanonik URL)", () => {
  it("sanitizeRedirectPath kontrol karakterleri ve harici yönlendirmeleri reddeder", () => {
    expect(sanitizeRedirectPath("/panel/arizalar?durum=OPEN")).toBe("/panel/arizalar?durum=OPEN");
    expect(sanitizeRedirectPath("/m/abc123token")).toBe("/m/abc123token");
    expect(sanitizeRedirectPath("/\t/evil.example")).toBe("/panel");
    expect(sanitizeRedirectPath("/\n//evil.example")).toBe("/panel");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/panel");
    expect(sanitizeRedirectPath("/\\evil.example")).toBe("/panel");
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/panel");
  });

  it("getClientIpFromHeaders en soldaki sahtelenebilir x-forwarded-for yerine güvenilen başlığı seçer", () => {
    const h = new Headers({
      "x-forwarded-for": "1.2.3.4, 198.51.100.22",
      "x-real-ip": "203.0.113.9",
    });
    expect(getClientIpFromHeaders(h)).toBe("203.0.113.9");

    const h2 = new Headers({
      "x-forwarded-for": "1.2.3.4, 198.51.100.22",
    });
    expect(getClientIpFromHeaders(h2)).toBe("198.51.100.22");
  });

  it("resolveCanonicalAppUrl APP_URL ve Vercel üretim alan adını öncelik sırasıyla çözer", () => {
    expect(
      resolveCanonicalAppUrl({
        APP_URL: "https://atolye.ornek.com/",
        VERCEL: "1",
        VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app",
      })
    ).toBe("https://atolye.ornek.com");

    expect(
      resolveCanonicalAppUrl({
        VERCEL: "1",
        VERCEL_PROJECT_PRODUCTION_URL: "atolye-asistani-kappa.vercel.app",
      })
    ).toBe("https://atolye-asistani-kappa.vercel.app");
  });
});

export type LogLevel = "debug" | "info" | "warn" | "error";

const LOG_LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEY_SUBSTRINGS = [
  "password",
  "parola",
  "passwd",
  "secret",
  "token",
  "apikey",
  "api_key",
  "authorization",
  "cookie",
  "session",
  "email",
  "eposta",
  "phone",
  "telefon",
  "database_url",
  "connectionstring",
  "reseturl",
  "inviteurl",
  "credential",
  "privatekey",
  "private_key",
  "headers",
  "prompt",
  "transcript",
] as const;

const REDACTED_VALUE = "[REDACTED]";
const MAX_DEPTH = 4;
const MAX_STRING_LENGTH = 300;
const MAX_ARRAY_ITEMS = 20;

function resolveActiveLogLevel(): LogLevel {
  const configured = process.env.LOG_LEVEL?.trim().toLowerCase();
  if (
    configured === "debug" ||
    configured === "info" ||
    configured === "warn" ||
    configured === "error"
  ) {
    return configured;
  }

  if (process.env.NODE_ENV === "production") {
    return "info";
  }
  if (process.env.NODE_ENV === "test") {
    return "error";
  }
  return "debug";
}

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[^a-z0-9_]/g, "");
  return SENSITIVE_KEY_SUBSTRINGS.some((fragment) => normalized.includes(fragment));
}

/**
 * Metin içindeki olası gizli anahtar, bağlantı dizesi, token ve e-posta kalıplarını temizler.
 */
export function redactSensitiveString(raw: string): string {
  const scrubbed = raw
    .replace(/postgres(?:ql)?:\/\/[^\s"'`<>]+/gi, "[REDACTED_DB_URL]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\bsk-ant-[A-Za-z0-9_-]{8,}/g, "[REDACTED_API_KEY]")
    .replace(/\bre_[A-Za-z0-9_-]{8,}/g, "[REDACTED_API_KEY]")
    .replace(
      /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
      "[REDACTED_EMAIL]"
    )
    .replace(
      /([?&](?:token|secret|key|password|code|email|auth)=)[^&\s#]+/gi,
      "$1[REDACTED]"
    )
    .replace(/(\/(?:davet|m)\/)[A-Za-z0-9_~.%-]+/gi, "$1[REDACTED]");

  if (scrubbed.length > MAX_STRING_LENGTH) {
    return `${scrubbed.slice(0, MAX_STRING_LENGTH)}…`;
  }
  return scrubbed;
}

/**
 * URL yolundaki sorgu parametrelerini ve hassas token segmentlerini (/davet/..., /m/...) maskeler.
 */
export function sanitizeUrlPath(rawPath: string): string {
  const withoutQuery = rawPath.split("?")[0]?.split("#")[0] ?? "/";
  return withoutQuery
    .replace(/^(\/davet\/)[^/]+/i, "$1[REDACTED]")
    .replace(/^(\/m\/)[^/]+/i, "$1[REDACTED]");
}

/**
 * Hata nesnesini güvenli ve hassas veriden arındırılmış bir özet nesnesine dönüştürür.
 * Üretimde iç hata mesajları veya yığın izi loglara basılmaz; yalnızca ad, kod ve digest tutulur.
 */
export function serializeSafeError(error: unknown): Record<string, unknown> {
  const isProduction = process.env.NODE_ENV === "production";

  if (error instanceof Error) {
    const record: Record<string, unknown> = {
      name: error.name || "Error",
    };

    const errorWithMeta = error as Error & { code?: unknown; digest?: unknown };
    if (typeof errorWithMeta.code === "string" && errorWithMeta.code.length <= 32) {
      record.code = errorWithMeta.code;
    }
    if (typeof errorWithMeta.digest === "string" && errorWithMeta.digest.length <= 64) {
      record.digest = errorWithMeta.digest;
    }

    if (!isProduction && error.message) {
      record.message = redactSensitiveString(error.message);
    }

    return record;
  }

  if (typeof error === "object" && error !== null) {
    const obj = error as { name?: unknown; code?: unknown; digest?: unknown };
    return {
      name: typeof obj.name === "string" ? obj.name : "UnknownError",
      ...(typeof obj.code === "string" && obj.code.length <= 32 ? { code: obj.code } : {}),
      ...(typeof obj.digest === "string" && obj.digest.length <= 64
        ? { digest: obj.digest }
        : {}),
    };
  }

  return { name: "UnknownError" };
}

/**
 * Log bağlamındaki tüm hassas alanları ve kalıpları özyinelemeli olarak maskeler.
 */
export function redactSensitiveData(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return redactSensitiveString(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof Error) {
    return serializeSafeError(value);
  }

  if (depth >= MAX_DEPTH) {
    return "[TRUNCATED]";
  }

  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => redactSensitiveData(item, depth + 1));
  }

  if (typeof value === "object") {
    const sanitized: Record<string, unknown> = {};
    for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(key)) {
        sanitized[key] = REDACTED_VALUE;
        continue;
      }
      if (key === "error" || key === "err") {
        sanitized[key] = serializeSafeError(entryValue);
        continue;
      }
      sanitized[key] = redactSensitiveData(entryValue, depth + 1);
    }
    return sanitized;
  }

  return String(value);
}

function writeLog(
  level: LogLevel,
  event: string,
  context?: Record<string, unknown>
): void {
  const activeLevel = resolveActiveLogLevel();
  if (LOG_LEVEL_WEIGHT[level] < LOG_LEVEL_WEIGHT[activeLevel]) {
    return;
  }

  const sanitizedContext = context
    ? (redactSensitiveData(context) as Record<string, unknown>)
    : undefined;

  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level,
    service: "atolye-asistani",
    event: redactSensitiveString(event),
    ...(sanitizedContext && Object.keys(sanitizedContext).length > 0
      ? { context: sanitizedContext }
      : {}),
  };

  const isProduction = process.env.NODE_ENV === "production";
  const output = isProduction
    ? JSON.stringify(entry)
    : `[${entry.timestamp}] ${level.toUpperCase()} ${entry.event}${
        sanitizedContext ? ` ${JSON.stringify(sanitizedContext)}` : ""
      }`;

  if (level === "error") {
    console.error(output);
  } else if (level === "warn") {
    console.warn(output);
  } else if (level === "info") {
    console.info(output);
  } else {
    console.debug(output);
  }
}

export const logger = {
  debug(event: string, context?: Record<string, unknown>): void {
    writeLog("debug", event, context);
  },
  info(event: string, context?: Record<string, unknown>): void {
    writeLog("info", event, context);
  },
  warn(event: string, context?: Record<string, unknown>): void {
    writeLog("warn", event, context);
  },
  error(event: string, context?: Record<string, unknown>): void {
    writeLog("error", event, context);
  },
};

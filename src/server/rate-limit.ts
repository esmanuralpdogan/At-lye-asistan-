type RateLimitEntry = {
  count: number;
  resetAt: number;
};

type RateLimitConfig = {
  max: number;
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

const MAX_MEMORY_ENTRIES = 10_000;

const globalForRateLimit = globalThis as unknown as {
  authRateLimitStore?: Map<string, RateLimitEntry>;
};

const store = globalForRateLimit.authRateLimitStore ?? new Map<string, RateLimitEntry>();
globalForRateLimit.authRateLimitStore = store;

function pruneExpired(now: number): void {
  if (store.size < 500) {
    return;
  }
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt <= now) {
      store.delete(key);
    }
  }
  if (store.size > MAX_MEMORY_ENTRIES) {
    const overflow = store.size - MAX_MEMORY_ENTRIES;
    let removed = 0;
    for (const key of store.keys()) {
      store.delete(key);
      removed += 1;
      if (removed >= overflow) {
        break;
      }
    }
  }
}

/**
 * Senkron bellek içi hız sınırı (birim testleri ve veritabanı erişilemediğinde yedek olarak kullanılır).
 * Üst kayıt sınırı (10.000) ile sınırsız bellek büyümesine karşı korumalıdır.
 */
export function checkRateLimit(key: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  pruneExpired(now);

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + config.windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, config.max - 1),
      retryAfterSeconds: Math.ceil(config.windowMs / 1000),
    };
  }

  if (existing.count >= config.max) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  store.set(key, existing);

  return {
    allowed: true,
    remaining: Math.max(0, config.max - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function resetRateLimitKey(key: string): void {
  store.delete(key);
}

/**
 * PostgreSQL (`rate_limits` tablosu) destekli kalıcı ve atomik hız sınırı.
 * Vercel sunucusuz (serverless) çoklu örnekleri ve yeniden başlatmalar arasında paylaşılır.
 */
export async function checkPersistentRateLimit(
  rawKey: string,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  const key = `app:${rawKey}`;
  const now = Date.now();
  const windowStart = BigInt(now - config.windowMs);
  const nowBigInt = BigInt(now);

  try {
    const { db } = await import("@/server/db");
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const existing = await db.rateLimit.findUnique({
        where: { key },
        select: { count: true, lastRequest: true },
      });

      if (!existing) {
        try {
          await db.rateLimit.create({
            data: {
              key,
              count: 1,
              lastRequest: nowBigInt,
            },
          });
          return {
            allowed: true,
            remaining: Math.max(0, config.max - 1),
            retryAfterSeconds: Math.ceil(config.windowMs / 1000),
          };
        } catch (error) {
          const isUnique =
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            (error as { code?: unknown }).code === "P2002";
          if (isUnique) {
            continue;
          }
          throw error;
        }
      }

      // Pencere süresi dolmuşsa atomik olarak 1'e sıfırla
      if (existing.lastRequest <= windowStart) {
        const resetResult = await db.rateLimit.updateMany({
          where: {
            key,
            lastRequest: { lte: windowStart },
          },
          data: {
            count: 1,
            lastRequest: nowBigInt,
          },
        });
        if (resetResult.count === 1) {
          return {
            allowed: true,
            remaining: Math.max(0, config.max - 1),
            retryAfterSeconds: Math.ceil(config.windowMs / 1000),
          };
        }
        continue;
      }

      // Limit aşıldıysa reddet
      if (existing.count >= config.max) {
        const elapsedMs = now - Number(existing.lastRequest);
        const remainingMs = Math.max(1000, config.windowMs - Math.max(0, elapsedMs));
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
        };
      }

      // Limit altındaysa atomik koşullu artır (TOCTOU yarışı önlemi)
      const incremented = await db.rateLimit.updateMany({
        where: {
          key,
          lastRequest: { gt: windowStart },
          count: { lt: config.max },
        },
        data: {
          count: { increment: 1 },
        },
      });

      if (incremented.count === 1) {
        const nextCount = existing.count + 1;
        const elapsedMs = now - Number(existing.lastRequest);
        const remainingMs = Math.max(1000, config.windowMs - Math.max(0, elapsedMs));
        return {
          allowed: true,
          remaining: Math.max(0, config.max - nextCount),
          retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
        };
      }
    }

    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(config.windowMs / 1000),
    };
  } catch {
    // Veritabanı geçici olarak erişilemezse sınırlı bellek deposuna düş
    return checkRateLimit(key, config);
  }
}

export async function resetPersistentRateLimitKey(rawKey: string): Promise<void> {
  const key = `app:${rawKey}`;
  store.delete(key);
  try {
    const { db } = await import("@/server/db");
    await db.rateLimit.deleteMany({ where: { key } });
  } catch {
    // Temizleme hatası akışı kesmez
  }
}

function normalizeIpCandidate(raw: string | null): string | null {
  if (!raw) {
    return null;
  }
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 64) {
    return null;
  }
  // Yalnızca geçerli IPv4 / IPv6 karakterlerine izin ver
  if (!/^[0-9a-fA-F:.]+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

/**
 * Güvenilen ters vekil başlıklarından istemci IP adresini çıkarır.
 * İstemci tarafından sahtelenebilen en soldaki `x-forwarded-for` değerine güvenmez:
 * - Vercel ortamında önce `x-vercel-forwarded-for` / `x-real-ip`
 * - VPS/Nginx ortamında önce `x-real-ip` (`$remote_addr`), yoksa en sağdaki `x-forwarded-for`
 */
export function getClientIpFromHeaders(headersList: Headers): string {
  if (process.env.VERCEL === "1") {
    const vercelForwarded = headersList.get("x-vercel-forwarded-for");
    if (vercelForwarded) {
      const parts = vercelForwarded.split(",").map((part) => part.trim()).filter(Boolean);
      const candidate = normalizeIpCandidate(parts[parts.length - 1] ?? null);
      if (candidate) {
        return candidate;
      }
    }
  }

  const realIp = normalizeIpCandidate(headersList.get("x-real-ip"));
  if (realIp) {
    return realIp;
  }

  const forwarded = headersList.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    const rightmost = normalizeIpCandidate(parts[parts.length - 1] ?? null);
    if (rightmost) {
      return rightmost;
    }
  }

  return "127.0.0.1";
}

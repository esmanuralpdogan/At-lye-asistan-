import { createHash } from "node:crypto";
import QRCode from "qrcode";

const MAX_CACHE_ENTRIES = 500;
const QR_ERROR_CORRECTION_LEVEL = "Q" as const;
const QR_MARGIN = 2;

type CachedPngEntry = {
  buffer: Buffer;
  etag: string;
};

type CachedSvgEntry = {
  svg: string;
  dataUrl: string;
  etag: string;
};

type GlobalQrCache = {
  png: Map<string, CachedPngEntry>;
  svg: Map<string, CachedSvgEntry>;
};

const globalForQrCache = globalThis as unknown as {
  __atolyeQrCache?: GlobalQrCache;
};

function getQrCache(): GlobalQrCache {
  if (!globalForQrCache.__atolyeQrCache) {
    globalForQrCache.__atolyeQrCache = {
      png: new Map<string, CachedPngEntry>(),
      svg: new Map<string, CachedSvgEntry>(),
    };
  }
  return globalForQrCache.__atolyeQrCache;
}

function setBoundedCacheEntry<T>(cache: Map<string, T>, key: string, value: T): void {
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, value);
}

function computeWeakEtag(payload: Buffer | string): string {
  const digest = createHash("sha256").update(payload).digest("base64url").slice(0, 22);
  return `"qr-${digest}"`;
}

/**
 * Sunucu tarafında PNG formatında QR görseli üretir ve bellekte önbelleğe alır.
 * Aynı URL ve genişlik için tekrar üretim yapmaz.
 */
export async function generateCachedQrPng(url: string, width = 512): Promise<CachedPngEntry> {
  const safeWidth = Math.min(1024, Math.max(128, Math.round(width)));
  const key = `png:${safeWidth}:${url}`;
  const cache = getQrCache().png;

  const hit = cache.get(key);
  if (hit) {
    return hit;
  }

  const buffer = await QRCode.toBuffer(url, {
    type: "png",
    width: safeWidth,
    margin: QR_MARGIN,
    errorCorrectionLevel: QR_ERROR_CORRECTION_LEVEL,
    color: {
      dark: "#000000ff",
      light: "#ffffffff",
    },
  });

  const entry: CachedPngEntry = {
    buffer,
    etag: computeWeakEtag(buffer),
  };

  setBoundedCacheEntry(cache, key, entry);
  return entry;
}

/**
 * Sunucu tarafında SVG formatında (vektör keskinliğinde) QR üretir ve önbelleğe alır.
 * Hem doğrudan SVG API yanıtı hem de `<img>` etiketi için güvenli base64 data URI döner.
 */
export async function generateCachedQrSvg(url: string, width = 512): Promise<CachedSvgEntry> {
  const safeWidth = Math.min(1024, Math.max(128, Math.round(width)));
  const key = `svg:${safeWidth}:${url}`;
  const cache = getQrCache().svg;

  const hit = cache.get(key);
  if (hit) {
    return hit;
  }

  const svg = await QRCode.toString(url, {
    type: "svg",
    width: safeWidth,
    margin: QR_MARGIN,
    errorCorrectionLevel: QR_ERROR_CORRECTION_LEVEL,
    color: {
      dark: "#000000",
      light: "#ffffff",
    },
  });

  const base64 = Buffer.from(svg, "utf8").toString("base64");
  const entry: CachedSvgEntry = {
    svg,
    dataUrl: `data:image/svg+xml;base64,${base64}`,
    etag: computeWeakEtag(svg),
  };

  setBoundedCacheEntry(cache, key, entry);
  return entry;
}

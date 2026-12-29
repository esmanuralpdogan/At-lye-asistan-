import { createHash, randomBytes } from "node:crypto";
import { resolveCanonicalAppUrl } from "@/server/app-url";

/**
 * 24 bayt = 192 bit kriptografik entropi -> 32 karakter URL-güvenli base64url.
 * Hem kaba kuvvet tahminine karşı yüksek güvenlik sağlar hem de QR kod yoğunluğunu
 * düşük tutarak atölye koşullarında telefon kamerasıyla hızlı okunabilirlik sunar.
 */
export const QR_TOKEN_BYTE_LENGTH = 24;

const SAFE_HOST_PATTERN = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

export function generateMachineQrToken(): string {
  return randomBytes(QR_TOKEN_BYTE_LENGTH).toString("base64url");
}

/**
 * Token değerini doğrudan URL sorgusuna açmadan önbellek sürüm etiketi üretir.
 * Token yenilendiğinde önbellek anahtarı otomatik olarak değişir.
 */
export function getQrTokenVersionTag(qrToken: string): string {
  return createHash("sha256").update(qrToken, "utf8").digest("hex").slice(0, 12);
}

export function buildMachineQrPath(qrToken: string): string {
  return `/m/${encodeURIComponent(qrToken)}`;
}

function isLocalhostHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "localhost" || lower === "127.0.0.1" || lower === "::1";
}

function parseConfiguredAppUrl(): URL {
  const raw = resolveCanonicalAppUrl();
  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
}

/**
 * QR kodların içine yazılacak baz uygulama URL'sini çözümler.
 * - Üretim ortamında daima `APP_URL` esas alınır (Host Header Injection önlemi).
 * - Geliştirme ortamında `APP_URL` localhost iken yerel ağ IP'si (ör. 192.168.x.x:3000)
 *   üzerinden erişildiyse telefonla QR okutma testi için o güvenli host kullanılır.
 */
export function resolveAppBaseUrl(requestHeaders?: Headers): string {
  const configured = parseConfiguredAppUrl();
  const configuredOrigin = configured.origin.replace(/\/+$/, "");

  if (process.env.NODE_ENV === "production" || !requestHeaders) {
    return configuredOrigin;
  }

  if (!isLocalhostHost(configured.hostname)) {
    return configuredOrigin;
  }

  const rawHost = (requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "")
    .split(",")[0]
    ?.trim();

  if (!rawHost || !SAFE_HOST_PATTERN.test(rawHost)) {
    return configuredOrigin;
  }

  const rawProto = (requestHeaders.get("x-forwarded-proto") ?? "")
    .split(",")[0]
    ?.trim()
    .toLowerCase();
  const protocol = rawProto === "https" || rawProto === "http" ? rawProto : configured.protocol.replace(":", "");

  return `${protocol}://${rawHost}`;
}

export function buildMachineQrUrl(qrToken: string, requestHeaders?: Headers): string {
  const baseUrl = resolveAppBaseUrl(requestHeaders);
  return `${baseUrl}${buildMachineQrPath(qrToken)}`;
}

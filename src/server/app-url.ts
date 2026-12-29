import type { NextRequest } from "next/server";

/**
 * Uygulamanın kanonik dış erişim adresini tek kaynaktan çözümler.
 * Öncelik sırası:
 *   1. `APP_URL` ortam değişkeni
 *   2. Vercel ortamında (`VERCEL=1`) `VERCEL_PROJECT_PRODUCTION_URL` veya `VERCEL_URL`
 *   3. Yerel geliştirme yedeği (`http://localhost:3000`)
 */
export function resolveCanonicalAppUrl(
  rawEnv: Record<string, string | undefined> = process.env
): string {
  const configured = rawEnv.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  if (rawEnv.VERCEL === "1") {
    const prodHost = rawEnv.VERCEL_PROJECT_PRODUCTION_URL?.trim();
    if (prodHost) {
      return `https://${prodHost.replace(/^https?:\/\//i, "").replace(/\/+$/, "")}`;
    }
    const previewHost = rawEnv.VERCEL_URL?.trim();
    if (previewHost) {
      return `https://${previewHost.replace(/^https?:\/\//i, "").replace(/\/+$/, "")}`;
    }
  }

  return "http://localhost:3000";
}

/**
 * Mutasyon yapan özel API uç noktalarında (POST/PATCH/DELETE) siteler arası ve
 * kardeş alt alan adı kaynaklı CSRF isteklerine karşı `Sec-Fetch-Site` ve `Origin`
 * başlıklarını doğrular.
 */
export function isSameOriginMutationRequest(request: NextRequest): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }

  const originHeader = request.headers.get("origin")?.trim();
  if (!originHeader) {
    // Non-browser / aynı kaynaklı bazı isteklerde Origin olmayabilir; Sec-Fetch-Site zaten kontrol edildi
    return true;
  }

  let parsedOrigin: string;
  try {
    parsedOrigin = new URL(originHeader).origin;
  } catch {
    return false;
  }

  const allowedOrigins = new Set<string>();
  try {
    allowedOrigins.add(new URL(resolveCanonicalAppUrl()).origin);
  } catch {
    // yoksay
  }

  try {
    allowedOrigins.add(request.nextUrl.origin);
  } catch {
    // yoksay
  }

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto =
    request.headers.get("x-forwarded-proto") ??
    (request.nextUrl.protocol.replace(":", "") || "https");
  if (host) {
    try {
      allowedOrigins.add(new URL(`${proto}://${host.split(",")[0]?.trim()}`).origin);
    } catch {
      // yoksay
    }
  }

  return allowedOrigins.has(parsedOrigin);
}

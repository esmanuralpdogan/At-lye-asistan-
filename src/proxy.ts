import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

const PROTECTED_PREFIXES = ["/panel", "/m"];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * Next.js 16 Proxy: korumalı sayfalara girişsiz erişimi veritabanı sorgusu
 * atmadan hafif çerez kontrolüyle /giris sayfasına yönlendirir.
 * Gerçek oturum doğrulaması her korumalı Server Component ve Action içinde yapılır.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isProtectedPath(pathname)) {
    const nextTarget = `${pathname}${search}`;
    const sessionCookie = getSessionCookie(request);
    if (!sessionCookie) {
      const loginUrl = new URL("/giris", request.url);
      loginUrl.searchParams.set("next", nextTarget);
      return NextResponse.redirect(loginUrl);
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-atolye-next-path", nextTarget);
    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/panel", "/panel/:path*", "/m/:path*"],
};

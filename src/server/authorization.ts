import { forbidden, redirect } from "next/navigation";
import type { UserRole } from "@/generated/prisma/enums";
import { hasRole } from "@/lib/roles";
import { getServerSession, type ActiveSession } from "@/server/session";

export type AuthorizationErrorCode = "UNAUTHENTICATED" | "FORBIDDEN";

export class AuthorizationError extends Error {
  readonly code: AuthorizationErrorCode;
  readonly statusCode: 401 | 403;

  constructor(code: AuthorizationErrorCode, message?: string) {
    super(
      message ??
        (code === "UNAUTHENTICATED"
          ? "Bu işlem için oturum açmanız gerekiyor."
          : "Bu işlemi gerçekleştirmek için yetkiniz bulunmuyor.")
    );
    this.name = "AuthorizationError";
    this.code = code;
    this.statusCode = code === "UNAUTHENTICATED" ? 401 : 403;
  }
}

export type RequireRoleOptions = {
  nextPath?: string;
  onUnauthorized?: "redirect" | "throw";
  onForbidden?: "forbidden" | "throw";
};

/**
 * Tek merkezli sunucu rol kontrolü.
 * İstek başına önbelleğe alınan `getServerSession()` üzerine kurulur; tekrar sorgu atmaz.
 *
 * - Sayfalarda (varsayılan): oturumsuz kullanıcıyı `/giris` sayfasına yönlendirir,
 *   rolü yetersiz kullanıcı için Next.js `forbidden()` (403) tetikler.
 * - Server Action / Route Handler içinde `{ onUnauthorized: "throw", onForbidden: "throw" }`
 *   veya `assertRole()` ile hata fırlatılarak kontrollü 401/403 yanıtı üretilir.
 */
export async function requireRole(
  allowedRoles: UserRole | readonly UserRole[],
  options: RequireRoleOptions = {}
): Promise<ActiveSession> {
  const { nextPath, onUnauthorized = "redirect", onForbidden = "forbidden" } = options;

  const session = await getServerSession();
  if (!session) {
    if (onUnauthorized === "throw") {
      throw new AuthorizationError("UNAUTHENTICATED");
    }
    const target = nextPath ? `/giris?next=${encodeURIComponent(nextPath)}` : "/giris";
    redirect(target);
  }

  if (!hasRole(session.user.role, allowedRoles)) {
    if (onForbidden === "throw") {
      throw new AuthorizationError("FORBIDDEN");
    }
    forbidden();
  }

  return session;
}

/**
 * Server Action ve Route Handler'lar için kontrollü hata fırlatan rol doğrulaması.
 */
export async function assertRole(
  allowedRoles: UserRole | readonly UserRole[]
): Promise<ActiveSession> {
  return requireRole(allowedRoles, {
    onUnauthorized: "throw",
    onForbidden: "throw",
  });
}

"use server";

import { UserRole } from "@/generated/prisma/enums";
import { AuthorizationError } from "@/server/authorization";
import { invalidateAdminDashboardCache } from "@/server/dashboard-cache";
import { checkPersistentRateLimit } from "@/server/rate-limit";
import { assertRoleWithTenantDb } from "@/server/tenant-db";

export type RefreshAdminDashboardResult = {
  status: "success" | "error";
  message: string;
};

/**
 * Yalnızca ADMIN rolündeki kullanıcının kendi işletmesine ait
 * yönetici paneli önbelleğini isteğe bağlı olarak yenilemesini sağlar.
 */
export async function refreshAdminDashboardAction(): Promise<RefreshAdminDashboardResult> {
  let session;
  try {
    ({ session } = await assertRoleWithTenantDb(UserRole.ADMIN));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `admin-dashboard-refresh:${session.user.organizationId}:${session.user.id}`,
    {
      max: 20,
      windowMs: 5 * 60 * 1000,
    }
  );

  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla yenileme isteği gönderildi. Lütfen biraz bekleyin.",
    };
  }

  invalidateAdminDashboardCache(session.user.organizationId, "action");

  return {
    status: "success",
    message: "Yönetici paneli verileri güncellendi.",
  };
}

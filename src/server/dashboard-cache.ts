import { revalidatePath, revalidateTag, updateTag } from "next/cache";

/**
 * İşletmeye özel yönetici paneli önbellek etiketi.
 * Her işletmenin verisi kendi etiketiyle önbelleklenir ve yalnızca o işletmenin
 * verileri değiştiğinde geçersiz kılınır.
 */
export function getAdminDashboardCacheTag(organizationId: string): string {
  return `admin-dashboard:${organizationId}`;
}

/**
 * Yönetici paneli önbelleğini güvenli biçimde geçersiz kılar.
 * - Server Action içinde (`mode: "action"`): `updateTag` ile anında read-your-own-writes geçersizleştirme.
 * - Route Handler içinde (`mode: "route"`): `revalidateTag(..., { expire: 0 })` ile anında geçersizleştirme.
 */
export function invalidateAdminDashboardCache(
  organizationId: string,
  mode: "action" | "route"
): void {
  const tag = getAdminDashboardCacheTag(organizationId);
  if (mode === "action") {
    updateTag(tag);
  } else {
    revalidateTag(tag, { expire: 0 });
  }
  revalidatePath("/panel/yonetim");
}

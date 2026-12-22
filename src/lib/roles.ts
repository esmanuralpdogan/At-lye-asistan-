import { UserRole } from "@/generated/prisma/enums";

export const USER_ROLE_LIST: readonly UserRole[] = [
  UserRole.OPERATOR,
  UserRole.TECHNICIAN,
  UserRole.ADMIN,
] as const;

export const USER_ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  OPERATOR: "QR okutup arıza bildirimi oluşturabilir ve kendi bildirimlerini takip edebilir.",
  TECHNICIAN: "Arızalara müdahale edebilir, bakım kayıtlarını ve yapay zekâ önerilerini yönetebilir.",
  ADMIN: "İşletme ayarlarını, çalışan davetlerini, rolleri ve tüm bakım verilerini yönetebilir.",
};

export function normalizeAllowedRoles(
  allowedRoles: UserRole | readonly UserRole[]
): readonly UserRole[] {
  return typeof allowedRoles === "string" ? [allowedRoles] : allowedRoles;
}

export function hasRole(
  role: UserRole,
  allowedRoles: UserRole | readonly UserRole[]
): boolean {
  return normalizeAllowedRoles(allowedRoles).includes(role);
}

export function isAdminRole(role: UserRole): boolean {
  return role === UserRole.ADMIN;
}

export function isTechnicianOrAdmin(role: UserRole): boolean {
  return role === UserRole.TECHNICIAN || role === UserRole.ADMIN;
}

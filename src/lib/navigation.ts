import { UserRole } from "@/generated/prisma/enums";

export type NavIconKey =
  | "dashboard"
  | "analytics"
  | "machines"
  | "faults"
  | "tasks"
  | "maintenance"
  | "users"
  | "palette";

export type NavItem = {
  href: string;
  label: string;
  shortLabel: string;
  icon: NavIconKey;
  /** Tanımlıysa yalnızca bu roller görebilir; tanımlı değilse tüm roller görebilir. */
  roles?: ReadonlyArray<UserRole>;
  /** Tam eşleşme gerekiyorsa true (ör. /panel alt sayfalarda aktif görünmesin). */
  exact?: boolean;
  /** Mobil alt gezinme çubuğunda kalabalık yapmaması için gizlenebilir (yan menüde kalır). */
  hideOnMobileNav?: boolean;
};

/**
 * Uygulamanın ana gezinme öğeleri.
 * Not: Yeni modüller (Makineler, Arızalar, Bakım) ilgili fazlarda buraya eklenir;
 * kırık/henüz olmayan rotalar menüde gösterilmez.
 */
export const APP_NAV_ITEMS: ReadonlyArray<NavItem> = [
  {
    href: "/panel",
    label: "Özet Panel",
    shortLabel: "Özet",
    icon: "dashboard",
    exact: true,
  },
  {
    href: "/panel/yonetim",
    label: "Yönetici Paneli",
    shortLabel: "Yönetim",
    icon: "analytics",
    roles: [UserRole.ADMIN],
    hideOnMobileNav: true,
  },
  {
    href: "/panel/makineler",
    label: "Makineler",
    shortLabel: "Makineler",
    icon: "machines",
  },
  {
    href: "/panel/arizalar",
    label: "Arızalar",
    shortLabel: "Arızalar",
    icon: "faults",
  },
  {
    href: "/panel/islerim",
    label: "Bana Atanan İşler",
    shortLabel: "İşlerim",
    icon: "tasks",
    roles: [UserRole.TECHNICIAN, UserRole.ADMIN],
  },
  {
    href: "/panel/bakim",
    label: "Periyodik Bakım",
    shortLabel: "Bakım",
    icon: "maintenance",
  },
  {
    href: "/panel/kullanicilar",
    label: "Kullanıcılar",
    shortLabel: "Ekip",
    icon: "users",
    roles: [UserRole.ADMIN],
    hideOnMobileNav: true,
  },
  ...(process.env.NODE_ENV !== "production"
    ? [
        {
          href: "/tasarim-sistemi",
          label: "Tasarım Sistemi",
          shortLabel: "Tasarım",
          icon: "palette" as const,
          hideOnMobileNav: true,
        },
      ]
    : []),
];

export function getNavItemsForRole(role: UserRole): NavItem[] {
  return APP_NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(role));
}

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.exact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

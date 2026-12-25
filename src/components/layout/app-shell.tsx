"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarClock,
  ClipboardCheck,
  Cog,
  LayoutDashboard,
  Palette,
  TriangleAlert,
  Users,
  Wrench,
} from "lucide-react";
import type { UserRole } from "@/generated/prisma/enums";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { RoleBadge } from "@/components/ui/role-badge";
import {
  getNavItemsForRole,
  isNavItemActive,
  type NavIconKey,
  type NavItem,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";

type AppShellUser = {
  fullName: string;
  email: string;
  role: UserRole;
};

type AppShellProps = {
  organizationName: string;
  organizationSector?: string | null;
  user: AppShellUser;
  /** İsteğe bağlı özel gezinme listesi (varsayılan olarak kullanıcının rolüne göre filtrelenir). */
  navItems?: ReadonlyArray<NavItem>;
  /** Yan menü ve mobil üst çubukta gösterilecek bildirim zili bileşeni. */
  notificationSlot?: ReactNode;
  desktopNotificationSlot?: ReactNode;
  /** Yan menü ve mobil üst çubukta gösterilecek çıkış/oturum aksiyonu. */
  headerAction?: ReactNode;
  sidebarFooterAction?: ReactNode;
  children: ReactNode;
};

const NAV_ICONS: Record<NavIconKey, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  analytics: BarChart3,
  machines: Cog,
  faults: TriangleAlert,
  tasks: ClipboardCheck,
  maintenance: CalendarClock,
  users: Users,
  palette: Palette,
};

/**
 * Tüm korumalı sayfalar ve örnek tasarım vitrini için ortak duyarlı yerleşim.
 * - Mobilde (< 768px): üst kompakt başlık + altta en az 44px dokunma hedefli alt gezinme çubuğu.
 * - Masaüstünde (>= 768px): solda sabit yan menü + sağda ferah içerik alanı.
 */
export function AppShell({
  organizationName,
  organizationSector,
  user,
  navItems,
  notificationSlot,
  desktopNotificationSlot,
  headerAction,
  sidebarFooterAction,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const visibleItems = navItems ?? getNavItemsForRole(user.role);
  const mobileItems = visibleItems.filter((item) => !item.hideOnMobileNav);

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-surface-muted md:flex-row print:block print:min-h-0 print:bg-white">
      {/* Klavye kullanıcıları için doğrudan ana içeriğe atlama bağlantısı */}
      <a
        href="#ana-icerik"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md print:hidden"
      >
        Ana içeriğe geç
      </a>

      {/* Masaüstü Sabit Yan Menü */}
      <aside
        aria-label="Yan gezinme paneli"
        className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-68 md:shrink-0 md:flex-col md:border-r md:border-sidebar-border md:bg-sidebar md:text-sidebar-foreground print:hidden"
      >
        <div className="flex items-center justify-between gap-2 border-b border-sidebar-border px-4 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wrench aria-hidden="true" className="size-5" />
            </div>
            <div className="min-w-0">
              <Link
                href="/panel"
                className="block truncate text-sm font-semibold tracking-tight text-sidebar-foreground hover:text-primary"
              >
                Atölye Asistanı
              </Link>
              <p className="truncate text-xs text-muted-foreground" title={organizationName}>
                {organizationName}
              </p>
            </div>
          </div>
          {desktopNotificationSlot ?? notificationSlot ?? null}
        </div>

        <nav aria-label="Ana menü" className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
          {visibleItems.map((item) => {
            const Icon = NAV_ICONS[item.icon];
            const active = isNavItemActive(pathname, item);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-primary/12 text-primary ring-1 ring-primary/25"
                    : "text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-sidebar-border p-4">
          <div className="rounded-lg border border-border bg-surface-muted/70 p-3">
            <p className="truncate text-sm font-semibold text-foreground">{user.fullName}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{user.email}</p>
            {organizationSector ? (
              <p className="mt-1 truncate text-xs text-muted-foreground">{organizationSector}</p>
            ) : null}
            <div className="mt-2.5">
              <RoleBadge role={user.role} />
            </div>
          </div>

          <ThemeToggle variant="segmented" className="w-full" />

          {sidebarFooterAction ? <div>{sidebarFooterAction}</div> : null}
        </div>
      </aside>

      {/* Sağ Ana Sütun */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobil Üst Başlık Çubuğu */}
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 py-2.5 backdrop-blur-xs md:hidden print:hidden">
          <Link href="/panel" className="flex min-h-11 min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wrench aria-hidden="true" className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-foreground">
                Atölye Asistanı
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {organizationName}
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5">
            {notificationSlot}
            <ThemeToggle variant="compact" />
            {headerAction}
          </div>
        </header>

        {/* Sayfa İçeriği */}
        <main
          id="ana-icerik"
          tabIndex={-1}
          className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 pb-24 outline-none sm:px-6 md:px-8 md:py-8 md:pb-10 print:m-0 print:block print:max-w-none print:p-0"
        >
          {children}
        </main>
      </div>

      {/* Mobil Alt Gezinme Çubuğu */}
      <nav
        aria-label="Mobil alt menü"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur-xs md:hidden print:hidden"
      >
        <ul
          className="mx-auto grid max-w-md gap-0.5 sm:gap-1"
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, mobileItems.length)}, minmax(0, 1fr))`,
          }}
        >
          {mobileItems.map((item) => {
            const Icon = NAV_ICONS[item.icon];
            const active = isNavItemActive(pathname, item);

            return (
              <li key={item.href} className="min-w-0">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1.5 text-[11px] font-semibold transition-colors sm:px-2 sm:text-xs",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                  )}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-primary"
                    />
                  ) : null}
                  <Icon aria-hidden="true" className="size-5 shrink-0" />
                  <span className="max-w-full truncate">{item.shortLabel}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

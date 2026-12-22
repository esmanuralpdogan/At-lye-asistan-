type UserStatusBadgeProps = {
  isActive: boolean;
};

/**
 * Kullanıcı aktif/pasif durum rozeti (ikon + metin + tasarım tokenı).
 */
export function UserStatusBadge({ isActive }: UserStatusBadgeProps) {
  if (isActive) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-status-success/35 bg-status-success/10 px-2.5 py-1 text-xs font-semibold leading-none text-status-success">
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          className="h-3.5 w-3.5 shrink-0"
        >
          <circle cx="10" cy="10" r="7" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m7.2 10.2 1.9 1.9 3.8-4.1" />
        </svg>
        <span>Aktif</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs font-semibold leading-none text-foreground-muted">
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        className="h-3.5 w-3.5 shrink-0"
      >
        <circle cx="10" cy="10" r="7" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.2 7.5v5M11.8 7.5v5" />
      </svg>
      <span>Pasif</span>
    </span>
  );
}

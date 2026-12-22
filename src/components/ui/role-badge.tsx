import { UserRole } from "@/generated/prisma/enums";
import { USER_ROLE_LABELS } from "@/lib/domain-labels";

type RoleBadgeProps = {
  role: UserRole;
};

const ROLE_STYLES: Record<UserRole, string> = {
  ADMIN: "border-primary/35 bg-primary/10 text-primary",
  TECHNICIAN: "border-status-warning/35 bg-status-warning/10 text-status-warning",
  OPERATOR: "border-status-success/35 bg-status-success/10 text-status-success",
};

function RoleIcon({ role }: { role: UserRole }) {
  if (role === UserRole.ADMIN) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        className="h-3.5 w-3.5 shrink-0"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M10 2.5 4.2 5v4.4c0 3.7 2.5 7 5.8 8.1 3.3-1.1 5.8-4.4 5.8-8.1V5L10 2.5Z"
        />
        <path strokeLinecap="round" strokeLinejoin="round" d="m7.75 10 1.5 1.5 3.25-3.25" />
      </svg>
    );
  }

  if (role === UserRole.TECHNICIAN) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        className="h-3.5 w-3.5 shrink-0"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12.7 3.7a4 4 0 0 0-4.9 5.3L3.6 13.2a1.6 1.6 0 1 0 2.2 2.2L10 11.2a4 4 0 0 0 5.3-4.9l-2 2-2.6-.6-.6-2.6 2.6-1.4Z"
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      className="h-3.5 w-3.5 shrink-0"
    >
      <circle cx="10" cy="6.5" r="3" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.2 16.2a5.8 5.8 0 0 1 11.6 0" />
    </svg>
  );
}

/**
 * Tutarlı rol rozeti: renk tek başına anlam taşımaz, ikon ve Türkçe etiket birlikte gösterilir.
 */
export function RoleBadge({ role }: RoleBadgeProps) {
  const label = USER_ROLE_LABELS[role] ?? role;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold leading-none ${ROLE_STYLES[role]}`}
    >
      <RoleIcon role={role} />
      <span>{label}</span>
    </span>
  );
}

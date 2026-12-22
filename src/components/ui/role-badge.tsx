import { ShieldCheck, User, Wrench } from "lucide-react";
import { UserRole } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { USER_ROLE_LABELS } from "@/lib/domain-labels";

type RoleBadgeProps = {
  role: UserRole;
  className?: string;
};

const ROLE_META = {
  [UserRole.ADMIN]: {
    variant: "outline" as const,
    extraClass: "border-primary/35 bg-primary/10 text-primary",
    Icon: ShieldCheck,
  },
  [UserRole.TECHNICIAN]: {
    variant: "warning" as const,
    extraClass: "",
    Icon: Wrench,
  },
  [UserRole.OPERATOR]: {
    variant: "success" as const,
    extraClass: "",
    Icon: User,
  },
};

/**
 * Tutarlı rol rozeti: renk tek başına anlam taşımaz, lucide-react ikonu ve Türkçe etiket birlikte gösterilir.
 */
export function RoleBadge({ role, className }: RoleBadgeProps) {
  const { variant, extraClass, Icon } = ROLE_META[role];
  const label = USER_ROLE_LABELS[role] ?? role;

  return (
    <Badge variant={variant} className={[extraClass, className].filter(Boolean).join(" ")}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

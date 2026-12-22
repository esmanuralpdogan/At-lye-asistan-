import type { ComponentProps } from "react";
import {
  AlertOctagon,
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CircleAlert,
  Clock,
  Minus,
  PauseCircle,
  TriangleAlert,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { FaultPriority, FaultStatus, MachineStatus } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import {
  FAULT_PRIORITY_LABELS,
  FAULT_STATUS_LABELS,
  MACHINE_STATUS_LABELS,
} from "@/lib/domain-labels";

type SemanticBadgeVariant = NonNullable<ComponentProps<typeof Badge>["variant"]>;

type BadgeMeta = {
  variant: SemanticBadgeVariant;
  Icon: LucideIcon;
};

const FAULT_PRIORITY_META: Record<FaultPriority, BadgeMeta> = {
  [FaultPriority.LOW]: { variant: "neutral", Icon: ArrowDown },
  [FaultPriority.MEDIUM]: { variant: "info", Icon: Minus },
  [FaultPriority.HIGH]: { variant: "warning", Icon: ArrowUp },
  [FaultPriority.CRITICAL]: { variant: "danger", Icon: AlertOctagon },
};

const FAULT_STATUS_META: Record<FaultStatus, BadgeMeta> = {
  [FaultStatus.OPEN]: { variant: "danger", Icon: CircleAlert },
  [FaultStatus.IN_PROGRESS]: { variant: "warning", Icon: Wrench },
  [FaultStatus.WAITING_PART]: { variant: "info", Icon: Clock },
  [FaultStatus.RESOLVED]: { variant: "success", Icon: CheckCircle2 },
  [FaultStatus.CLOSED]: { variant: "neutral", Icon: Archive },
};

const MACHINE_STATUS_META: Record<MachineStatus, BadgeMeta> = {
  [MachineStatus.ACTIVE]: { variant: "success", Icon: CheckCircle2 },
  [MachineStatus.FAULTY]: { variant: "danger", Icon: TriangleAlert },
  [MachineStatus.IN_MAINTENANCE]: { variant: "warning", Icon: Wrench },
  [MachineStatus.INACTIVE]: { variant: "neutral", Icon: PauseCircle },
};

/**
 * Arıza aciliyet rozeti: renk, ikon ve Türkçe etiket birlikte gösterilir.
 */
export function FaultPriorityBadge({
  priority,
  className,
}: {
  priority: FaultPriority;
  className?: string;
}) {
  const { variant, Icon } = FAULT_PRIORITY_META[priority];
  const label = FAULT_PRIORITY_LABELS[priority] ?? priority;

  return (
    <Badge variant={variant} className={className}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

/**
 * Arıza durumu rozeti: renk, ikon ve Türkçe etiket birlikte gösterilir.
 */
export function FaultStatusBadge({
  status,
  className,
}: {
  status: FaultStatus;
  className?: string;
}) {
  const { variant, Icon } = FAULT_STATUS_META[status];
  const label = FAULT_STATUS_LABELS[status] ?? status;

  return (
    <Badge variant={variant} className={className}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

/**
 * Makine durumu rozeti: renk, ikon ve Türkçe etiket birlikte gösterilir.
 */
export function MachineStatusBadge({
  status,
  className,
}: {
  status: MachineStatus;
  className?: string;
}) {
  const { variant, Icon } = MACHINE_STATUS_META[status];
  const label = MACHINE_STATUS_LABELS[status] ?? status;

  return (
    <Badge variant={variant} className={className}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

import type { ComponentProps } from "react";
import {
  AlertOctagon,
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CircleAlert,
  CircleHelp,
  Minus,
  PauseCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  AiConfidenceLevel,
  FaultPriority,
  FaultStatus,
  MachineCriticality,
  MachineStatus,
} from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import {
  AI_CONFIDENCE_LABELS,
  FAULT_PRIORITY_LABELS,
  FAULT_STATUS_LABELS,
  MACHINE_CRITICALITY_LABELS,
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
  [FaultStatus.INVESTIGATING]: { variant: "info", Icon: Search },
  [FaultStatus.IN_PROGRESS]: { variant: "warning", Icon: Wrench },
  [FaultStatus.RESOLVED]: { variant: "success", Icon: CheckCircle2 },
  [FaultStatus.CLOSED]: { variant: "neutral", Icon: Archive },
};

const MACHINE_STATUS_META: Record<MachineStatus, BadgeMeta> = {
  [MachineStatus.ACTIVE]: { variant: "success", Icon: CheckCircle2 },
  [MachineStatus.FAULTY]: { variant: "danger", Icon: TriangleAlert },
  [MachineStatus.IN_MAINTENANCE]: { variant: "warning", Icon: Wrench },
  [MachineStatus.INACTIVE]: { variant: "neutral", Icon: PauseCircle },
};

const MACHINE_CRITICALITY_META: Record<MachineCriticality, BadgeMeta> = {
  [MachineCriticality.LOW]: { variant: "neutral", Icon: ArrowDown },
  [MachineCriticality.MEDIUM]: { variant: "info", Icon: Minus },
  [MachineCriticality.HIGH]: { variant: "warning", Icon: ArrowUp },
  [MachineCriticality.CRITICAL]: { variant: "danger", Icon: AlertOctagon },
};

const AI_CONFIDENCE_META: Record<AiConfidenceLevel, BadgeMeta> = {
  [AiConfidenceLevel.LOW]: { variant: "warning", Icon: CircleHelp },
  [AiConfidenceLevel.MEDIUM]: { variant: "info", Icon: ShieldAlert },
  [AiConfidenceLevel.HIGH]: { variant: "success", Icon: ShieldCheck },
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

/**
 * Makine kritiklik seviyesi rozeti: renk, ikon ve Türkçe etiket birlikte gösterilir.
 */
export function MachineCriticalityBadge({
  criticality,
  className,
}: {
  criticality: MachineCriticality;
  className?: string;
}) {
  const { variant, Icon } = MACHINE_CRITICALITY_META[criticality];
  const label = MACHINE_CRITICALITY_LABELS[criticality] ?? criticality;

  return (
    <Badge variant={variant} className={className}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

/**
 * Arşivlenmiş makine rozeti.
 */
export function MachineArchivedBadge({ className }: { className?: string }) {
  return (
    <Badge variant="neutral" className={className}>
      <Archive aria-hidden="true" />
      <span>Arşivlendi</span>
    </Badge>
  );
}

/**
 * Yapay zekâ güven seviyesi rozeti: renk, ikon ve Türkçe etiket birlikte gösterilir.
 */
export function AiConfidenceBadge({
  level,
  className,
}: {
  level: AiConfidenceLevel;
  className?: string;
}) {
  const { variant, Icon } = AI_CONFIDENCE_META[level];
  const label = AI_CONFIDENCE_LABELS[level] ?? level;

  return (
    <Badge variant={variant} className={className}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

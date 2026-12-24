import type { ComponentProps } from "react";
import {
  AlertOctagon,
  Archive,
  ArrowDown,
  ArrowUp,
  Bell,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  CircleHelp,
  ClipboardCheck,
  Clock,
  Minus,
  PauseCircle,
  Repeat2,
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
  MaintenanceType,
  NotificationType,
} from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import {
  AI_CONFIDENCE_LABELS,
  FAULT_PRIORITY_LABELS,
  FAULT_STATUS_LABELS,
  MACHINE_CRITICALITY_LABELS,
  MACHINE_STATUS_LABELS,
  MAINTENANCE_TYPE_LABELS,
  NOTIFICATION_TYPE_LABELS,
} from "@/lib/domain-labels";
import {
  formatDueCountdownTr,
  type MaintenancePlanDueStatus,
} from "@/lib/maintenance-schedule";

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

const MAINTENANCE_TYPE_META: Record<MaintenanceType, BadgeMeta> = {
  [MaintenanceType.CORRECTIVE]: { variant: "success", Icon: CheckCircle2 },
  [MaintenanceType.PREVENTIVE]: { variant: "info", Icon: CalendarCheck2 },
  [MaintenanceType.INSPECTION]: { variant: "neutral", Icon: ClipboardCheck },
};

const MAINTENANCE_DUE_META: Record<MaintenancePlanDueStatus, BadgeMeta> = {
  OVERDUE: { variant: "danger", Icon: AlertOctagon },
  DUE_TODAY: { variant: "warning", Icon: Clock },
  UPCOMING: { variant: "warning", Icon: CalendarClock },
  SCHEDULED: { variant: "info", Icon: CalendarCheck2 },
  INACTIVE: { variant: "neutral", Icon: PauseCircle },
};

const NOTIFICATION_TYPE_META: Record<NotificationType, BadgeMeta> = {
  [NotificationType.MAINTENANCE_OVERDUE]: { variant: "danger", Icon: AlertOctagon },
  [NotificationType.MAINTENANCE_DUE]: { variant: "warning", Icon: CalendarClock },
  [NotificationType.RECURRING_FAULT]: { variant: "danger", Icon: Repeat2 },
  [NotificationType.FAULT_CREATED]: { variant: "info", Icon: TriangleAlert },
  [NotificationType.FAULT_ASSIGNED]: { variant: "info", Icon: Wrench },
  [NotificationType.FAULT_STATUS_CHANGED]: { variant: "neutral", Icon: Bell },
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

/**
 * Tekrar eden arıza rozeti: aynı makine ve kategoride son 30 günde 3+ arıza durumunda kullanılır.
 */
export function RecurringFaultBadge({
  count,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <Badge variant="danger" className={className}>
      <Repeat2 aria-hidden="true" />
      <span>
        {count !== undefined && count >= 3
          ? `Tekrar Eden Arıza (${count})`
          : "Tekrar Eden Arıza"}
      </span>
    </Badge>
  );
}

/**
 * Bakım işlem türü rozeti: renk, ikon ve Türkçe etiket birlikte gösterilir.
 */
export function MaintenanceTypeBadge({
  type,
  className,
}: {
  type: MaintenanceType;
  className?: string;
}) {
  const { variant, Icon } = MAINTENANCE_TYPE_META[type];
  const label = MAINTENANCE_TYPE_LABELS[type] ?? type;

  return (
    <Badge variant={variant} className={className}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

/**
 * Periyodik bakım planı zamanlama durumu rozeti (gecikti, bugün, yaklaşıyor, planlı, pasif).
 */
export function MaintenancePlanDueBadge({
  status,
  daysUntilDue,
  overdueDays,
  className,
}: {
  status: MaintenancePlanDueStatus;
  daysUntilDue: number;
  overdueDays: number;
  className?: string;
}) {
  const { variant, Icon } = MAINTENANCE_DUE_META[status];
  const label = formatDueCountdownTr(status, daysUntilDue, overdueDays);

  return (
    <Badge variant={variant} className={className}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

/**
 * Bildirim türü rozeti: renk, ikon ve Türkçe etiket birlikte gösterilir.
 */
export function NotificationTypeBadge({
  type,
  className,
}: {
  type: NotificationType;
  className?: string;
}) {
  const { variant, Icon } = NOTIFICATION_TYPE_META[type];
  const label = NOTIFICATION_TYPE_LABELS[type] ?? type;

  return (
    <Badge variant={variant} className={className}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

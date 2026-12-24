import { FaultStatus } from "@/generated/prisma/enums";
import { FAULT_STATUS_LABELS } from "@/lib/domain-labels";

export type FaultWorkflowStepMeta = {
  status: FaultStatus;
  stepNumber: number;
  label: string;
  shortLabel: string;
  description: string;
};

/**
 * Arıza yaşam döngüsünün 5 sıralı adımı:
 * AÇIK -> İNCELENİYOR -> ÇÖZÜLÜYOR -> ÇÖZÜLDÜ -> KAPALI
 */
export const FAULT_WORKFLOW_STEPS: ReadonlyArray<FaultWorkflowStepMeta> = [
  {
    status: FaultStatus.OPEN,
    stepNumber: 1,
    label: "Açık",
    shortLabel: "Açık",
    description: "Arıza bildirildi, teknisyen incelemesi bekleniyor.",
  },
  {
    status: FaultStatus.INVESTIGATING,
    stepNumber: 2,
    label: "İnceleniyor",
    shortLabel: "İnceleniyor",
    description: "Teknisyen makineyi inceliyor ve kök nedeni tespit ediyor.",
  },
  {
    status: FaultStatus.IN_PROGRESS,
    stepNumber: 3,
    label: "Çözülüyor",
    shortLabel: "Çözülüyor",
    description: "Onarım ve parça değişimi işlemleri yürütülüyor.",
  },
  {
    status: FaultStatus.RESOLVED,
    stepNumber: 4,
    label: "Çözüldü",
    shortLabel: "Çözüldü",
    description: "Onarım tamamlandı, son kontrol ve kapanış bekleniyor.",
  },
  {
    status: FaultStatus.CLOSED,
    stepNumber: 5,
    label: "Kapalı",
    shortLabel: "Kapalı",
    description: "Arıza doğrulandı ve kalıcı olarak kapatıldı.",
  },
];

export const ACTIVE_FAULT_STATUSES: ReadonlyArray<FaultStatus> = [
  FaultStatus.OPEN,
  FaultStatus.INVESTIGATING,
  FaultStatus.IN_PROGRESS,
];

/**
 * Sunucuda ve arayüzde kullanılan geçerli durum geçiş kuralları.
 * - İleri akış: AÇIK -> İNCELENİYOR -> ÇÖZÜLÜYOR -> ÇÖZÜLDÜ -> KAPALI
 * - Kontrollü geri alma: ÇÖZÜLÜYOR -> İNCELENİYOR, ÇÖZÜLDÜ -> ÇÖZÜLÜYOR
 * - KAPALI durumu son durumdur; buradan başka duruma geçilemez.
 */
export const ALLOWED_FAULT_STATUS_TRANSITIONS: Record<
  FaultStatus,
  ReadonlyArray<FaultStatus>
> = {
  [FaultStatus.OPEN]: [FaultStatus.INVESTIGATING],
  [FaultStatus.INVESTIGATING]: [FaultStatus.IN_PROGRESS],
  [FaultStatus.IN_PROGRESS]: [FaultStatus.RESOLVED, FaultStatus.INVESTIGATING],
  [FaultStatus.RESOLVED]: [FaultStatus.CLOSED, FaultStatus.IN_PROGRESS],
  [FaultStatus.CLOSED]: [],
};

export function getFaultStepIndex(status: FaultStatus): number {
  const index = FAULT_WORKFLOW_STEPS.findIndex((step) => step.status === status);
  return index === -1 ? 0 : index;
}

export function isActiveFaultStatus(status: FaultStatus): boolean {
  return (
    status === FaultStatus.OPEN ||
    status === FaultStatus.INVESTIGATING ||
    status === FaultStatus.IN_PROGRESS
  );
}

export function getAllowedNextStatuses(from: FaultStatus): ReadonlyArray<FaultStatus> {
  return ALLOWED_FAULT_STATUS_TRANSITIONS[from] ?? [];
}

export function canTransitionFaultStatus(from: FaultStatus, to: FaultStatus): boolean {
  if (from === to) {
    return false;
  }
  return getAllowedNextStatuses(from).includes(to);
}

export function getPrimaryNextStatus(from: FaultStatus): FaultStatus | null {
  const allowed = getAllowedNextStatuses(from);
  return allowed[0] ?? null;
}

export function getTransitionActionLabel(from: FaultStatus, to: FaultStatus): string {
  if (from === FaultStatus.OPEN && to === FaultStatus.INVESTIGATING) {
    return "İncelemeye Al";
  }
  if (from === FaultStatus.INVESTIGATING && to === FaultStatus.IN_PROGRESS) {
    return "Çözüme Başla";
  }
  if (from === FaultStatus.IN_PROGRESS && to === FaultStatus.RESOLVED) {
    return "Çözüldü Olarak İşaretle";
  }
  if (from === FaultStatus.IN_PROGRESS && to === FaultStatus.INVESTIGATING) {
    return "İncelemeye Geri Al";
  }
  if (from === FaultStatus.RESOLVED && to === FaultStatus.CLOSED) {
    return "Arızayı Kapat";
  }
  if (from === FaultStatus.RESOLVED && to === FaultStatus.IN_PROGRESS) {
    return "Tekrar Çözüme Al";
  }
  return `${FAULT_STATUS_LABELS[to]} Yap`;
}

export function getTransitionValidationError(from: FaultStatus, to: FaultStatus): string {
  if (from === to) {
    return `Arıza zaten "${FAULT_STATUS_LABELS[from]}" durumunda.`;
  }

  if (from === FaultStatus.CLOSED) {
    return "Kapatılmış bir arızanın durumu değiştirilemez.";
  }

  const allowed = getAllowedNextStatuses(from);
  if (allowed.length === 0) {
    return `"${FAULT_STATUS_LABELS[from]}" durumundan başka bir duruma geçiş yapılamaz.`;
  }

  const allowedLabels = allowed.map((status) => `"${FAULT_STATUS_LABELS[status]}"`).join(" veya ");
  return `"${FAULT_STATUS_LABELS[from]}" durumundan doğrudan "${FAULT_STATUS_LABELS[to]}" durumuna geçilemez. Geçerli sonraki adım: ${allowedLabels}.`;
}

/**
 * Başlangıç ve bitiş zamanlarından duruş süresini dakika cinsinden hesaplar.
 */
export function calculateDowntimeMinutes(startedAt: Date, endedAt: Date): number {
  const diffMs = endedAt.getTime() - startedAt.getTime();
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return 0;
  }
  return Math.round(diffMs / 60_000);
}

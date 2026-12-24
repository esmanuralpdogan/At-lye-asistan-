export type MaintenancePlanDueStatus =
  | "OVERDUE"
  | "DUE_TODAY"
  | "UPCOMING"
  | "SCHEDULED"
  | "INACTIVE";

export const DEFAULT_UPCOMING_THRESHOLD_DAYS = 7;
export const MAX_REMINDER_DAYS_BEFORE = 30;

export const PERIOD_PRESET_DAYS: ReadonlyArray<{ days: number; label: string }> = [
  { days: 7, label: "Haftalık (7 gün)" },
  { days: 15, label: "15 gün" },
  { days: 30, label: "Aylık (30 gün)" },
  { days: 60, label: "2 Aylık (60 gün)" },
  { days: 90, label: "3 Aylık (90 gün)" },
  { days: 180, label: "6 Aylık (180 gün)" },
  { days: 365, label: "Yıllık (365 gün)" },
];

export const REMINDER_DAY_OPTIONS: ReadonlyArray<{ days: number; label: string }> = [
  { days: 1, label: "1 gün önce" },
  { days: 3, label: "3 gün önce" },
  { days: 7, label: "7 gün önce" },
  { days: 14, label: "14 gün önce" },
  { days: 30, label: "30 gün önce" },
];

const istanbulDateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Europe/Istanbul",
});

/**
 * Bir tarihi `Europe/Istanbul` saat dilimine göre `YYYY-MM-DD` anahtarına dönüştürür.
 */
export function toIstanbulDateKey(date: Date): string {
  return istanbulDateKeyFormatter.format(date);
}

/**
 * `YYYY-MM-DD` formatındaki iki takvim günü arasındaki tam gün farkını döndürür (`target - base`).
 */
export function diffDateKeysInDays(baseDateKey: string, targetDateKey: string): number {
  const baseMs = Date.parse(`${baseDateKey}T00:00:00Z`);
  const targetMs = Date.parse(`${targetDateKey}T00:00:00Z`);
  if (Number.isNaN(baseMs) || Number.isNaN(targetMs)) {
    return 0;
  }
  return Math.round((targetMs - baseMs) / (24 * 60 * 60 * 1000));
}

/**
 * `YYYY-MM-DD` tarih dizesini UTC öğlen (`12:00:00Z`) Date nesnesine çevirir;
 * böylece saat dilimi kaymalarında gün değişimi yaşanmaz.
 */
export function parseDateInputToMiddayUtc(dateInput: string): Date {
  return new Date(`${dateInput}T12:00:00Z`);
}

/**
 * Verilen tarihe belirtilen gün sayısını ekler.
 */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

/**
 * `YYYY-MM-DD` dizesine gün ekleyip yeniden `YYYY-MM-DD` döndürür.
 */
export function addDaysToDateInput(dateInput: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput) || !Number.isFinite(days)) {
    return "";
  }
  const base = parseDateInputToMiddayUtc(dateInput);
  if (Number.isNaN(base.getTime())) {
    return "";
  }
  const next = addDays(base, Math.trunc(days));
  const year = next.getUTCFullYear();
  const month = String(next.getUTCMonth() + 1).padStart(2, "0");
  const day = String(next.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Bakım planının güncel durumunu (gecikti, bugün, yaklaşıyor, planlı, pasif)
 * ve kalan/geciken gün sayısını hesaplar.
 */
export function computePlanDueState(
  nextDueAt: Date | string,
  isActive: boolean,
  upcomingThresholdDays = DEFAULT_UPCOMING_THRESHOLD_DAYS,
  now = new Date()
): {
  status: MaintenancePlanDueStatus;
  daysUntilDue: number;
  overdueDays: number;
} {
  const dueDate = typeof nextDueAt === "string" ? new Date(nextDueAt) : nextDueAt;
  const todayKey = toIstanbulDateKey(now);
  const dueKey = toIstanbulDateKey(dueDate);
  const daysUntilDue = diffDateKeysInDays(todayKey, dueKey);

  if (!isActive) {
    return {
      status: "INACTIVE",
      daysUntilDue,
      overdueDays: daysUntilDue < 0 ? Math.abs(daysUntilDue) : 0,
    };
  }

  if (daysUntilDue < 0) {
    return {
      status: "OVERDUE",
      daysUntilDue,
      overdueDays: Math.abs(daysUntilDue),
    };
  }

  if (daysUntilDue === 0) {
    return {
      status: "DUE_TODAY",
      daysUntilDue: 0,
      overdueDays: 0,
    };
  }

  if (daysUntilDue <= upcomingThresholdDays) {
    return {
      status: "UPCOMING",
      daysUntilDue,
      overdueDays: 0,
    };
  }

  return {
    status: "SCHEDULED",
    daysUntilDue,
    overdueDays: 0,
  };
}

export function formatMaintenancePeriodTr(intervalDays: number): string {
  if (intervalDays === 1) {
    return "Her gün";
  }
  if (intervalDays === 7) {
    return "Her 7 günde bir (Haftalık)";
  }
  if (intervalDays === 30) {
    return "Her 30 günde bir (Aylık)";
  }
  if (intervalDays === 90) {
    return "Her 90 günde bir (3 Aylık)";
  }
  if (intervalDays === 180) {
    return "Her 180 günde bir (6 Aylık)";
  }
  if (intervalDays === 365) {
    return "Her 365 günde bir (Yıllık)";
  }
  return `Her ${intervalDays} günde bir`;
}

export function formatDueCountdownTr(
  status: MaintenancePlanDueStatus,
  daysUntilDue: number,
  overdueDays: number
): string {
  switch (status) {
    case "INACTIVE":
      return "Pasif plan";
    case "OVERDUE":
      return `${overdueDays} gün gecikti`;
    case "DUE_TODAY":
      return "Bugün yapılmalı";
    case "UPCOMING":
      return `${daysUntilDue} gün kaldı`;
    case "SCHEDULED":
      return `${daysUntilDue} gün sonra`;
  }
}

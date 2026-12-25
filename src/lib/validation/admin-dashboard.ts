import { z } from "zod";

export const DASHBOARD_RANGE_PRESETS = ["30g", "90g", "180g", "365g", "ozel"] as const;
export type DashboardRangePreset = (typeof DASHBOARD_RANGE_PRESETS)[number];
export type StandardDashboardPreset = Exclude<DashboardRangePreset, "ozel">;

export const DEFAULT_DASHBOARD_PRESET: StandardDashboardPreset = "180g";
export const MAX_CUSTOM_RANGE_DAYS = 366;

export const DASHBOARD_PRESET_LABELS: Record<StandardDashboardPreset, string> = {
  "30g": "Son 30 Gün",
  "90g": "Son 90 Gün",
  "180g": "Son 6 Ay",
  "365g": "Son 1 Yıl",
};

export const DASHBOARD_PRESET_DAYS: Record<StandardDashboardPreset, number> = {
  "30g": 30,
  "90g": 90,
  "180g": 180,
  "365g": 365,
};

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const istanbulDateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const MONTH_SHORT_LABELS_TR = [
  "Oca",
  "Şub",
  "Mar",
  "Nis",
  "May",
  "Haz",
  "Tem",
  "Ağu",
  "Eyl",
  "Eki",
  "Kas",
  "Ara",
] as const;

const MONTH_FULL_LABELS_TR = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
] as const;

export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_REGEX.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function getIstanbulTodayDateKey(now = new Date()): string {
  return istanbulDateKeyFormatter.format(now);
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function diffDateKeysInDays(fromDateKey: string, toDateKey: string): number {
  const [fy, fm, fd] = fromDateKey.split("-").map(Number);
  const [ty, tm, td] = toDateKey.split("-").map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / (24 * 60 * 60 * 1000)) + 1;
}

export function dateKeyToIstanbulStart(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00.000+03:00`);
}

export function dateKeyToIstanbulEnd(dateKey: string): Date {
  return new Date(`${dateKey}T23:59:59.999+03:00`);
}

export function formatDateKeyTr(dateKey: string): string {
  if (!isValidDateKey(dateKey)) {
    return dateKey;
  }
  const [year, month, day] = dateKey.split("-");
  return `${day}.${month}.${year}`;
}

export type IstanbulMonthBucket = {
  monthKey: string;
  label: string;
  fullLabel: string;
  start: Date;
  end: Date;
};

/**
 * Seçili `Europe/Istanbul` tarih aralığını kapsayan takvim ayı kovalarını üretir.
 * İlk ve son ay kovası seçilen başlangıç/bitiş sınırlarına tam oturur.
 */
export function buildIstanbulMonthBuckets(
  fromDateKey: string,
  toDateKey: string
): IstanbulMonthBucket[] {
  const [fromYear, fromMonth] = fromDateKey.split("-").map(Number);
  const [toYear, toMonth] = toDateKey.split("-").map(Number);

  const rangeStart = dateKeyToIstanbulStart(fromDateKey);
  const rangeEnd = dateKeyToIstanbulEnd(toDateKey);

  const buckets: IstanbulMonthBucket[] = [];
  let year = fromYear;
  let month = fromMonth;

  while (year < toYear || (year === toYear && month <= toMonth)) {
    const monthStr = String(month).padStart(2, "0");
    const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const lastDayStr = String(lastDayOfMonth).padStart(2, "0");

    const monthStart = dateKeyToIstanbulStart(`${year}-${monthStr}-01`);
    const monthEnd = dateKeyToIstanbulEnd(`${year}-${monthStr}-${lastDayStr}`);

    const clampedStart = monthStart.getTime() < rangeStart.getTime() ? rangeStart : monthStart;
    const clampedEnd = monthEnd.getTime() > rangeEnd.getTime() ? rangeEnd : monthEnd;

    const shortYear = String(year).slice(-2);
    buckets.push({
      monthKey: `${year}-${monthStr}`,
      label: `${MONTH_SHORT_LABELS_TR[month - 1]} ${shortYear}`,
      fullLabel: `${MONTH_FULL_LABELS_TR[month - 1]} ${year}`,
      start: clampedStart,
      end: clampedEnd,
    });

    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }

    if (buckets.length >= 24) {
      break;
    }
  }

  return buckets;
}

const rawQuerySchema = z.object({
  aralik: z.string().trim().max(16).optional(),
  baslangic: z.string().trim().max(16).optional(),
  bitis: z.string().trim().max(16).optional(),
});

export type AdminDashboardRawQuery = {
  aralik?: string;
  baslangic?: string;
  bitis?: string;
};

export type ResolvedDashboardDateRange = {
  preset: DashboardRangePreset;
  fromDateKey: string;
  toDateKey: string;
  fromDate: Date;
  toDate: Date;
  dayCount: number;
  label: string;
  validationError: string | null;
};

function buildStandardRange(
  preset: StandardDashboardPreset,
  now: Date,
  validationError: string | null = null
): ResolvedDashboardDateRange {
  const toDateKey = getIstanbulTodayDateKey(now);
  const days = DASHBOARD_PRESET_DAYS[preset];
  const fromDateKey = addDaysToDateKey(toDateKey, -(days - 1));

  return {
    preset,
    fromDateKey,
    toDateKey,
    fromDate: dateKeyToIstanbulStart(fromDateKey),
    toDate: dateKeyToIstanbulEnd(toDateKey),
    dayCount: days,
    label: DASHBOARD_PRESET_LABELS[preset],
    validationError,
  };
}

/**
 * URL veya API sorgu parametrelerinden yönetici paneli tarih aralığını Zod ile doğrular.
 * Geçersiz özel aralıklarda hatayı açıklayıcı Türkçe mesajla döndürür ve güvenli varsayılana düşer.
 */
export function resolveAdminDashboardDateRange(
  rawInput: AdminDashboardRawQuery,
  now = new Date()
): ResolvedDashboardDateRange {
  const parsed = rawQuerySchema.safeParse(rawInput);
  if (!parsed.success) {
    return buildStandardRange(
      DEFAULT_DASHBOARD_PRESET,
      now,
      "Tarih filtresi parametreleri geçersiz olduğu için varsayılan aralık gösteriliyor."
    );
  }

  const { aralik, baslangic, bitis } = parsed.data;
  const wantsCustom = aralik === "ozel" || Boolean(baslangic || bitis);

  if (wantsCustom) {
    if (!baslangic || !bitis) {
      return buildStandardRange(
        DEFAULT_DASHBOARD_PRESET,
        now,
        "Özel tarih aralığı için hem başlangıç hem bitiş tarihi seçilmelidir."
      );
    }

    if (!isValidDateKey(baslangic) || !isValidDateKey(bitis)) {
      return buildStandardRange(
        DEFAULT_DASHBOARD_PRESET,
        now,
        "Geçersiz tarih formatı. Lütfen geçerli bir başlangıç ve bitiş tarihi seçin."
      );
    }

    if (baslangic > bitis) {
      return buildStandardRange(
        DEFAULT_DASHBOARD_PRESET,
        now,
        "Başlangıç tarihi bitiş tarihinden sonra olamaz."
      );
    }

    const dayCount = diffDateKeysInDays(baslangic, bitis);
    if (dayCount > MAX_CUSTOM_RANGE_DAYS) {
      return buildStandardRange(
        DEFAULT_DASHBOARD_PRESET,
        now,
        `Özel tarih aralığı en fazla ${MAX_CUSTOM_RANGE_DAYS} gün olabilir.`
      );
    }

    return {
      preset: "ozel",
      fromDateKey: baslangic,
      toDateKey: bitis,
      fromDate: dateKeyToIstanbulStart(baslangic),
      toDate: dateKeyToIstanbulEnd(bitis),
      dayCount,
      label: "Özel Tarih Aralığı",
      validationError: null,
    };
  }

  if (aralik && aralik in DASHBOARD_PRESET_DAYS) {
    return buildStandardRange(aralik as StandardDashboardPreset, now);
  }

  return buildStandardRange(DEFAULT_DASHBOARD_PRESET, now);
}

export function buildAdminDashboardQueryString(range: {
  preset: DashboardRangePreset;
  fromDateKey?: string;
  toDateKey?: string;
}): string {
  const params = new URLSearchParams();
  if (range.preset === "ozel" && range.fromDateKey && range.toDateKey) {
    params.set("aralik", "ozel");
    params.set("baslangic", range.fromDateKey);
    params.set("bitis", range.toDateKey);
  } else if (range.preset !== DEFAULT_DASHBOARD_PRESET) {
    params.set("aralik", range.preset);
  }
  return params.toString();
}

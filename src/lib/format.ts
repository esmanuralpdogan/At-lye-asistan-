const tryCurrencyFormatter = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("tr-TR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

const dateTimeFormatter = new Intl.DateTimeFormat("tr-TR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});

const timeOnlyFormatter = new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});

const istanbulDayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Europe/Istanbul",
});

const longDateTrFormatter = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Istanbul",
});

const decimalTrFormatter = new Intl.NumberFormat("tr-TR", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatHoursTr(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours) || hours < 0) {
    return "—";
  }
  return `${decimalTrFormatter.format(hours)} saat`;
}

export function formatPercentTr(percent: number | null): string {
  if (percent === null || !Number.isFinite(percent)) {
    return "—";
  }
  return `%${decimalTrFormatter.format(percent)}`;
}

export function formatCurrencyTry(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) {
    return "Belirtilmedi";
  }
  return tryCurrencyFormatter.format(amount);
}

export function formatDateTr(iso: string | null): string {
  if (!iso) {
    return "Belirtilmedi";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Belirtilmedi";
  }
  return dateFormatter.format(date);
}

export function formatDateTimeTr(iso: string | null): string {
  if (!iso) {
    return "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return dateTimeFormatter.format(date);
}

export function isoToDateInputValue(iso: string | null): string {
  if (!iso) {
    return "";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function numberToDecimalInputValue(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) {
    return "";
  }
  return String(amount).replace(".", ",");
}

export function formatFileSizeBytesTr(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "0 B";
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  return `${(kb / 1024).toFixed(1).replace(".", ",")} MB`;
}

export function formatDurationMinutesTr(totalMinutes: number | null): string {
  if (totalMinutes === null || !Number.isFinite(totalMinutes) || totalMinutes < 0) {
    return "—";
  }
  const rounded = Math.round(totalMinutes);
  if (rounded < 1) {
    return "1 dakikadan az";
  }
  const days = Math.floor(rounded / (60 * 24));
  const hours = Math.floor((rounded % (60 * 24)) / 60);
  const minutes = rounded % 60;

  const parts: string[] = [];
  if (days > 0) {
    parts.push(`${days} gün`);
  }
  if (hours > 0) {
    parts.push(`${hours} saat`);
  }
  if (minutes > 0 && days === 0) {
    parts.push(`${minutes} dakika`);
  }
  return parts.join(" ") || "1 dakikadan az";
}

export function formatTimeTr(iso: string | null): string {
  if (!iso) {
    return "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return timeOnlyFormatter.format(date);
}

export function getIstanbulDateKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "0000-00-00";
  }
  return istanbulDayKeyFormatter.format(date);
}

export function formatTimelineDateGroupTr(dateKey: string, now = new Date()): string {
  const todayKey = istanbulDayKeyFormatter.format(now);
  const yesterdayKey = istanbulDayKeyFormatter.format(
    new Date(now.getTime() - 24 * 60 * 60 * 1000)
  );

  const sampleDate = new Date(`${dateKey}T12:00:00+03:00`);
  const formattedDate = Number.isNaN(sampleDate.getTime())
    ? dateKey
    : longDateTrFormatter.format(sampleDate);

  if (dateKey === todayKey) {
    return `Bugün — ${formattedDate}`;
  }
  if (dateKey === yesterdayKey) {
    return `Dün — ${formattedDate}`;
  }
  return formattedDate;
}

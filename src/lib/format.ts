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
});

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

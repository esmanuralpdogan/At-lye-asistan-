/**
 * RFC 4180 uyumlu ve CSV formül enjeksiyonuna (Excel / LibreOffice / Google Sheets DDE)
 * karşı korumalı CSV oluşturma yardımcıları.
 */

const FORMULA_TRIGGER_PATTERN = /^[\s\u0000-\u001F]*[=+\-@\t\r]/;

export type CsvCellValue = string | number | boolean | null | undefined;

/**
 * Hücre değerini spreadsheet formül enjeksiyonuna karşı temizler.
 * Baştaki boşluk/kontrol karakterleri dahil `=`, `+`, `-`, `@`, `\t`, `\r` ile
 * başlayan tüm metin değerlerinin başına tek tırnak (`'`) eklenir.
 */
export function sanitizeCsvCell(value: CsvCellValue): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }

  if (typeof value === "boolean") {
    return value ? "Evet" : "Hayır";
  }

  // NUL baytlarını temizle, satır sonlarını normalize et
  const cleaned = value
    .replaceAll("\u0000", "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  if (cleaned.length === 0) {
    return "";
  }

  if (FORMULA_TRIGGER_PATTERN.test(cleaned)) {
    return `'${cleaned}`;
  }

  return cleaned;
}

/**
 * Tek bir CSV hücresini formül enjeksiyonundan arındırır ve RFC 4180 biçiminde kaçırır.
 */
export function escapeCsvCell(value: CsvCellValue): string {
  const safe = sanitizeCsvCell(value);
  const needsQuotes =
    safe.includes(",") ||
    safe.includes('"') ||
    safe.includes("\n") ||
    safe.includes("\r");

  if (!needsQuotes) {
    return safe;
  }

  return `"${safe.replaceAll('"', '""')}"`;
}

/**
 * Başlık satırı ve veri satırlarından UTF-8 BOM ekli CSV metni üretir.
 * UTF-8 BOM, Türkçe karakterlerin Excel'de bozulmadan açılmasını sağlar.
 */
export function buildCsvDocument(
  headers: readonly string[],
  rows: ReadonlyArray<readonly CsvCellValue[]>
): string {
  const lines: string[] = [headers.map((header) => escapeCsvCell(header)).join(",")];

  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(","));
  }

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

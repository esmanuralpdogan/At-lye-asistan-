import { NextResponse, type NextRequest } from "next/server";
import { UserRole } from "@/generated/prisma/enums";
import { buildCsvDocument, type CsvCellValue } from "@/lib/csv";
import { MACHINE_STATUS_LABELS } from "@/lib/domain-labels";
import {
  formatDateKeyTr,
  resolveAdminDashboardDateRange,
} from "@/lib/validation/admin-dashboard";
import { getCachedAdminDashboardData } from "@/server/admin-dashboard";
import { AuthorizationError } from "@/server/authorization";
import { checkPersistentRateLimit } from "@/server/rate-limit";
import { assertRoleWithTenantDb } from "@/server/tenant-db";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

const CSV_HEADERS = [
  "Bölüm",
  "Kod / Dönem / Kategori",
  "Ad / Açıklama",
  "Durum / Pay",
  "Arıza Sayısı",
  "Açık Arıza",
  "Duruş (dk)",
  "Duruş (saat)",
  "Saatlik Maliyet (TRY)",
  "Duruş Maliyeti (TRY)",
  "Parça / Bakım Gideri (TRY)",
  "Toplam Maliyet (TRY)",
] as const;

/**
 * Yönetici paneli özet raporunu CSV olarak dışa aktarır.
 *
 * Güvenlik kontrolleri:
 * - Yalnızca ADMIN rolüne açıktır (Operatör ve Teknisyen için 403).
 * - Yalnızca oturumdaki işletmenin (`organizationId`) verilerini içerir.
 * - Tarih parametreleri Zod ile doğrulanır; hız sınırı uygulanır.
 * - Tüm hücreler `buildCsvDocument` ile CSV formül enjeksiyonuna karşı temizlenir.
 */
export async function GET(request: NextRequest) {
  let session;
  try {
    ({ session } = await assertRoleWithTenantDb(UserRole.ADMIN));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { error: "Oturum doğrulanamadı." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const rateCheck = await checkPersistentRateLimit(
    `admin-dashboard-csv:${session.user.organizationId}:${session.user.id}`,
    {
      max: 20,
      windowMs: 15 * 60 * 1000,
    }
  );

  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error:
          "Kısa sürede çok fazla CSV dışa aktarım isteği gönderildi. Lütfen birkaç dakika sonra tekrar deneyin.",
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rateCheck.retryAfterSeconds),
        },
      }
    );
  }

  const sp = request.nextUrl.searchParams;
  const range = resolveAdminDashboardDateRange({
    aralik: sp.get("aralik") ?? undefined,
    baslangic: sp.get("baslangic") ?? undefined,
    bitis: sp.get("bitis") ?? undefined,
  });

  if (range.validationError) {
    return NextResponse.json(
      { error: range.validationError },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const snapshot = await getCachedAdminDashboardData(
    session.user.organizationId,
    range.fromDateKey,
    range.toDateKey
  );

  const { kpis } = snapshot;
  const rows: CsvCellValue[][] = [];

  // 1. Özet KPI Satırı
  rows.push([
    "Genel Özet",
    `${formatDateKeyTr(range.fromDateKey)} - ${formatDateKeyTr(range.toDateKey)}`,
    `${snapshot.organizationName} (${range.label})`,
    kpis.avgResolutionMinutes !== null
      ? `Ort. Çözüm: ${kpis.avgResolutionMinutes} dk`
      : "Ort. Çözüm: —",
    kpis.periodFaultCount,
    kpis.openFaultCount,
    kpis.totalDowntimeMinutes,
    kpis.totalDowntimeHours,
    kpis.organizationHourlyDowntimeCost,
    kpis.downtimeCost,
    kpis.partsCost,
    kpis.totalEstimatedCost,
  ]);

  // 2. Makine Bazlı Satırlar
  for (const machine of snapshot.machineBreakdown) {
    rows.push([
      "Makine Bazlı",
      machine.code,
      machine.name,
      MACHINE_STATUS_LABELS[machine.status],
      machine.faultCount,
      machine.openFaultCount,
      machine.downtimeMinutes,
      machine.downtimeHours,
      machine.hourlyRate > 0 ? machine.hourlyRate : null,
      machine.downtimeCost,
      machine.partsCost,
      machine.totalCost,
    ]);
  }

  // 3. Aylık Duruş Satırları
  for (const month of snapshot.monthlyDowntime) {
    rows.push([
      "Aylık Duruş",
      month.monthKey,
      month.fullLabel,
      `${month.stoppedFaultCount} duruşlu arıza`,
      month.faultCount,
      null,
      month.downtimeMinutes,
      month.downtimeHours,
      null,
      month.downtimeCost,
      null,
      null,
    ]);
  }

  // 4. Kategori Dağılımı Satırları
  for (const cat of snapshot.categoryDistribution) {
    rows.push([
      "Kategori Dağılımı",
      cat.category,
      cat.label,
      `%${cat.sharePercent}`,
      cat.faultCount,
      null,
      cat.downtimeMinutes,
      cat.downtimeHours,
      null,
      null,
      null,
      null,
    ]);
  }

  const csvContent = buildCsvDocument(CSV_HEADERS, rows);
  const filename = `yonetici-ozet-raporu-${range.fromDateKey}_${range.toDateKey}.csv`;

  const headers = new Headers({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "X-Export-Row-Count": String(rows.length),
  });

  return new NextResponse(csvContent, { status: 200, headers });
}

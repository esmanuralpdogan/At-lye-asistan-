import { NextResponse, type NextRequest } from "next/server";
import { UserRole } from "@/generated/prisma/enums";
import { buildCsvDocument, type CsvCellValue } from "@/lib/csv";
import {
  FAULT_CATEGORY_LABELS,
  FAULT_PRIORITY_LABELS,
  FAULT_STATUS_LABELS,
  MAINTENANCE_TYPE_LABELS,
} from "@/lib/domain-labels";
import { formatDateTimeTr } from "@/lib/format";
import { machineHistoryFilterSchema } from "@/lib/validation/machine-history";
import { machineIdSchema } from "@/lib/validation/machines";
import { AuthorizationError } from "@/server/authorization";
import {
  getMachineHistoryRowsForCsv,
  type SerializedTimelineItem,
} from "@/server/machine-history";
import { checkPersistentRateLimit } from "@/server/rate-limit";
import { assertRoleWithTenantDb } from "@/server/tenant-db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const EXPORT_ALLOWED_ROLES: readonly UserRole[] = [
  UserRole.TECHNICIAN,
  UserRole.ADMIN,
];

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

const CSV_HEADERS = [
  "Tarih / Saat",
  "Kayıt Türü",
  "Makine Kodu",
  "Makine Adı",
  "Başlık / Özet",
  "Kategori / Bakım Türü",
  "Durum",
  "Aciliyet",
  "Tekrar Eden Arıza",
  "Makine Durdu mu",
  "İlgili Kişi",
  "Süre (dk)",
  "Maliyet (TRY)",
  "Değişen Parçalar",
  "Detay / Açıklama",
] as const;

function sanitizeFilenameSegment(value: string): string {
  return (
    value
      .replace(/[^A-Za-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "makine"
  );
}

function getIstanbulDateStamp(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function timelineItemToCsvRow(
  item: SerializedTimelineItem,
  machine: { code: string; name: string }
): CsvCellValue[] {
  if (item.kind === "FAULT") {
    return [
      formatDateTimeTr(item.occurredAt),
      "Arıza",
      machine.code,
      machine.name,
      item.title,
      FAULT_CATEGORY_LABELS[item.category],
      FAULT_STATUS_LABELS[item.status],
      FAULT_PRIORITY_LABELS[item.priority],
      item.isRecurring ? "Evet" : "Hayır",
      item.machineStopped ? "Evet" : "Hayır",
      item.assignedToName
        ? `${item.reportedByName} (Atanan: ${item.assignedToName})`
        : item.reportedByName,
      item.downtimeMinutes,
      item.estimatedCost,
      "",
      item.description,
    ];
  }

  const eventLabel =
    item.kind === "RESOLUTION" ? "Çözüm / Onarım" : "Periyodik Bakım / Kontrol";
  const categoryOrType = item.faultCategory
    ? `${MAINTENANCE_TYPE_LABELS[item.maintenanceType]} (${FAULT_CATEGORY_LABELS[item.faultCategory]})`
    : MAINTENANCE_TYPE_LABELS[item.maintenanceType];
  const detailParts = [
    item.faultTitle ? `İlgili arıza: ${item.faultTitle}` : null,
    item.planTitle ? `Bakım planı: ${item.planTitle}` : null,
    item.details,
  ].filter(Boolean);

  return [
    formatDateTimeTr(item.occurredAt),
    eventLabel,
    machine.code,
    machine.name,
    item.summary,
    categoryOrType,
    "Tamamlandı",
    "",
    "",
    "",
    item.performedByName,
    item.durationMinutes,
    item.cost,
    item.replacedParts ?? "",
    detailParts.join(" | "),
  ];
}

/**
 * Makine bakım ve arıza geçmişini CSV olarak dışa aktarır.
 *
 * Güvenlik kontrolleri:
 * - Yalnızca TEKNİSYEN ve YÖNETİCİ rolleri erişebilir (Operatör için 403).
 * - Kiracı izolasyonu (`tenantDb`) ile yalnızca kendi işletme verisi dışa aktarılır (IDOR -> 404).
 * - Hız sınırı uygulanır.
 * - Tüm hücre içerikleri `buildCsvDocument` / `escapeCsvCell` ile formül enjeksiyonuna karşı temizlenir.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(EXPORT_ALLOWED_ROLES));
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
    `machine-history-csv:${session.user.organizationId}:${session.user.id}`,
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

  const { id } = await context.params;
  const parsedId = machineIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Geçersiz makine kimliği." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const sp = request.nextUrl.searchParams;
  const parsedFilter = machineHistoryFilterSchema.safeParse({
    q: sp.get("q") ?? undefined,
    tur: sp.get("tur") ?? undefined,
    kategori: sp.get("kategori") ?? undefined,
    donem: sp.get("donem") ?? undefined,
    tekrar: sp.get("tekrar") ?? undefined,
  });

  if (!parsedFilter.success) {
    return NextResponse.json(
      { error: "Geçersiz dışa aktarım filtre parametreleri." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const filter = parsedFilter.data;

  const machine = await tenantDb.machine.findUnique({
    where: { id: parsedId.data },
    select: {
      id: true,
      code: true,
      name: true,
    },
  });

  if (!machine) {
    return NextResponse.json(
      { error: "Makine işletmenizde bulunamadı." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const { items, truncated } = await getMachineHistoryRowsForCsv(
    tenantDb,
    machine.id,
    filter
  );

  const rows = items.map((item) => timelineItemToCsvRow(item, machine));
  const csvContent = buildCsvDocument(CSV_HEADERS, rows);

  const safeCode = sanitizeFilenameSegment(machine.code);
  const dateStamp = getIstanbulDateStamp();
  const filename = `bakim-gecmisi-${safeCode}-${dateStamp}.csv`;

  const headers = new Headers({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "X-Export-Row-Count": String(rows.length),
  });

  if (truncated) {
    headers.set("X-Export-Truncated", "true");
  }

  return new NextResponse(csvContent, { status: 200, headers });
}

import { cacheLife, cacheTag } from "next/cache";
import {
  FaultCategory,
  MachineCriticality,
  MachineStatus,
  MaintenanceType,
} from "@/generated/prisma/enums";
import {
  computeTotalMaintenanceCost,
  resolveEffectiveHourlyRate,
  roundCurrency,
  toPositiveFiniteNumber,
} from "@/lib/cost-calculation";
import { FAULT_CATEGORY_LABELS } from "@/lib/domain-labels";
import { ACTIVE_FAULT_STATUSES } from "@/lib/fault-workflow";
import {
  buildIstanbulMonthBuckets,
  dateKeyToIstanbulEnd,
  dateKeyToIstanbulStart,
} from "@/lib/validation/admin-dashboard";
import { getAdminDashboardCacheTag } from "@/server/dashboard-cache";
import { createTenantDb } from "@/server/tenant-db";

export type AdminDashboardKpis = {
  openFaultCount: number;
  totalOrgOpenFaultCount: number;
  stoppedOpenFaultCount: number;
  periodFaultCount: number;
  resolvedFaultCount: number;
  avgResolutionMinutes: number | null;
  stoppedFaultCount: number;
  totalDowntimeMinutes: number;
  totalDowntimeHours: number;
  downtimeCost: number;
  partsCost: number;
  correctivePartsCost: number;
  preventivePartsCost: number;
  totalEstimatedCost: number;
  organizationHourlyDowntimeCost: number | null;
};

export type MonthlyDowntimePoint = {
  monthKey: string;
  label: string;
  fullLabel: string;
  faultCount: number;
  stoppedFaultCount: number;
  downtimeMinutes: number;
  downtimeHours: number;
  downtimeCost: number;
};

export type MachineFaultMetric = {
  machineId: string;
  code: string;
  name: string;
  location: string | null;
  status: MachineStatus;
  criticality: MachineCriticality;
  isArchived: boolean;
  faultCount: number;
  openFaultCount: number;
  stoppedFaultCount: number;
  downtimeMinutes: number;
  downtimeHours: number;
  hourlyRate: number;
  usesOrgFallbackRate: boolean;
  downtimeCost: number;
  partsCost: number;
  maintenanceLogCount: number;
  totalCost: number;
};

export type CategoryDistributionPoint = {
  category: FaultCategory;
  label: string;
  faultCount: number;
  sharePercent: number;
  downtimeMinutes: number;
  downtimeHours: number;
};

export type AdminDashboardSnapshot = {
  organizationName: string;
  organizationSector: string | null;
  fromDateKey: string;
  toDateKey: string;
  generatedAt: string;
  kpis: AdminDashboardKpis;
  monthlyDowntime: MonthlyDowntimePoint[];
  machineBreakdown: MachineFaultMetric[];
  categoryDistribution: CategoryDistributionPoint[];
};

function decimalToNumber(
  value: { toNumber(): number } | number | null | undefined
): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const num = typeof value === "number" ? value : value.toNumber();
  return Number.isFinite(num) ? num : null;
}

function roundTwo(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundOne(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

/**
 * Yönetici panelinin tüm KPI, aylık duruş, makine bazlı arıza ve kategori dağılımı
 * verilerini PostgreSQL toplama (`count`, `aggregate`, `groupBy`) sorgularıyla hesaplar
 * ve işletmeye özel önbellek etiketiyle (`admin-dashboard:<organizationId>`) saklar.
 *
 * Güvenlik:
 * - Çağıran katman (Sayfa / API Route) mutlaka `UserRole.ADMIN` doğrulaması yaptıktan sonra
 *   yalnızca oturumdaki `organizationId` ile bu fonksiyonu çağırmalıdır.
 * - Tüm sorgular `createTenantDb(organizationId)` üzerinden zorunlu kiracı izolasyonuyla çalışır.
 */
export async function getCachedAdminDashboardData(
  organizationId: string,
  fromDateKey: string,
  toDateKey: string
): Promise<AdminDashboardSnapshot> {
  "use cache";
  cacheLife({
    stale: 60,
    revalidate: 180,
    expire: 900,
  });
  cacheTag(getAdminDashboardCacheTag(organizationId));

  const tenantDb = createTenantDb(organizationId);
  const fromDate = dateKeyToIstanbulStart(fromDateKey);
  const toDate = dateKeyToIstanbulEnd(toDateKey);
  const monthBuckets = buildIstanbulMonthBuckets(fromDateKey, toDateKey);

  const [
    organization,
    periodOpenFaultCount,
    totalOrgOpenFaultCount,
    stoppedOpenFaultCount,
    resolutionAggregate,
    machineFaultGroups,
    machineOpenGroups,
    categoryGroups,
    maintenanceCostGroups,
    machines,
    monthlyGroupsList,
  ] = await Promise.all([
    tenantDb.organization.findUnique({
      where: { id: organizationId },
      select: {
        name: true,
        sector: true,
        hourlyDowntimeCost: true,
      },
    }),
    tenantDb.fault.count({
      where: {
        startedAt: { gte: fromDate, lte: toDate },
        status: { in: [...ACTIVE_FAULT_STATUSES] },
      },
    }),
    tenantDb.fault.count({
      where: {
        status: { in: [...ACTIVE_FAULT_STATUSES] },
      },
    }),
    tenantDb.fault.count({
      where: {
        status: { in: [...ACTIVE_FAULT_STATUSES] },
        machineStopped: true,
      },
    }),
    tenantDb.fault.aggregate({
      where: {
        startedAt: { gte: fromDate, lte: toDate },
        resolvedAt: { not: null },
        downtimeMinutes: { not: null },
      },
      _avg: {
        downtimeMinutes: true,
      },
      _count: {
        _all: true,
      },
    }),
    tenantDb.fault.groupBy({
      by: ["machineId", "machineStopped"],
      where: {
        startedAt: { gte: fromDate, lte: toDate },
      },
      _count: {
        _all: true,
      },
      _sum: {
        downtimeMinutes: true,
      },
    }),
    tenantDb.fault.groupBy({
      by: ["machineId"],
      where: {
        startedAt: { gte: fromDate, lte: toDate },
        status: { in: [...ACTIVE_FAULT_STATUSES] },
      },
      _count: {
        _all: true,
      },
    }),
    tenantDb.fault.groupBy({
      by: ["category", "machineStopped"],
      where: {
        startedAt: { gte: fromDate, lte: toDate },
      },
      _count: {
        _all: true,
      },
      _sum: {
        downtimeMinutes: true,
      },
    }),
    tenantDb.maintenanceLog.groupBy({
      by: ["machineId", "type"],
      where: {
        performedAt: { gte: fromDate, lte: toDate },
      },
      _sum: {
        cost: true,
      },
      _count: {
        _all: true,
      },
    }),
    tenantDb.machine.findMany({
      orderBy: [{ code: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        location: true,
        status: true,
        criticality: true,
        hourlyDowntimeCost: true,
        archivedAt: true,
      },
    }),
    Promise.all(
      monthBuckets.map((bucket) =>
        tenantDb.fault.groupBy({
          by: ["machineId", "machineStopped"],
          where: {
            startedAt: { gte: bucket.start, lte: bucket.end },
          },
          _count: {
            _all: true,
          },
          _sum: {
            downtimeMinutes: true,
          },
        })
      )
    ),
  ]);

  const orgHourlyCost = toPositiveFiniteNumber(organization?.hourlyDowntimeCost);
  const fallbackOrgRate = orgHourlyCost ?? 0;

  // Makine saatlik duruş maliyeti haritası (makineye özel tanımlı değilse işletme varsayılanı)
  const machineRateMap = new Map<string, { rate: number; usesOrgFallback: boolean }>();
  for (const machine of machines) {
    const resolved = resolveEffectiveHourlyRate({
      machineHourlyCost: machine.hourlyDowntimeCost,
      organizationHourlyCost: orgHourlyCost,
    });
    machineRateMap.set(machine.id, {
      rate: resolved.hourlyRate ?? 0,
      usesOrgFallback: resolved.usesOrganizationFallback,
    });
  }

  // Makine bazlı arıza ve duruş özetleri
  const machineFaultStats = new Map<
    string,
    { faultCount: number; stoppedFaultCount: number; downtimeMinutes: number }
  >();
  let periodFaultCount = 0;
  let stoppedFaultCount = 0;
  let totalDowntimeMinutes = 0;

  for (const row of machineFaultGroups) {
    const current = machineFaultStats.get(row.machineId) ?? {
      faultCount: 0,
      stoppedFaultCount: 0,
      downtimeMinutes: 0,
    };
    const rowCount = row._count._all;
    const rowDowntime = row._sum.downtimeMinutes ?? 0;

    current.faultCount += rowCount;
    periodFaultCount += rowCount;

    if (row.machineStopped) {
      current.stoppedFaultCount += rowCount;
      current.downtimeMinutes += rowDowntime;
      stoppedFaultCount += rowCount;
      totalDowntimeMinutes += rowDowntime;
    }

    machineFaultStats.set(row.machineId, current);
  }

  const machineOpenMap = new Map<string, number>();
  for (const row of machineOpenGroups) {
    machineOpenMap.set(row.machineId, row._count._all);
  }

  // Parça / bakım giderleri (makine ve bakım türü bazında)
  const machinePartsMap = new Map<string, { cost: number; count: number }>();
  let correctivePartsCost = 0;
  let preventivePartsCost = 0;

  for (const row of maintenanceCostGroups) {
    const costValue = decimalToNumber(row._sum.cost) ?? 0;
    const current = machinePartsMap.get(row.machineId) ?? { cost: 0, count: 0 };
    current.cost = roundTwo(current.cost + costValue);
    current.count += row._count._all;
    machinePartsMap.set(row.machineId, current);

    if (row.type === MaintenanceType.CORRECTIVE) {
      correctivePartsCost = roundTwo(correctivePartsCost + costValue);
    } else {
      preventivePartsCost = roundTwo(preventivePartsCost + costValue);
    }
  }

  const partsCost = roundTwo(correctivePartsCost + preventivePartsCost);

  // Makine kırılımı ve toplam duruş maliyeti hesabı:
  // Maliyet = (duruş dakikası / 60) × saatlik maliyet + parça gideri
  let totalDowntimeCost = 0;
  const machineBreakdown: MachineFaultMetric[] = [];

  for (const machine of machines) {
    const faultStat = machineFaultStats.get(machine.id);
    const partsStat = machinePartsMap.get(machine.id);
    const hasActivity = Boolean(faultStat || partsStat);

    // Arşivli makineleri yalnızca seçili dönemde kaydı varsa rapora dahil et
    if (machine.archivedAt && !hasActivity) {
      continue;
    }

    const faultCount = faultStat?.faultCount ?? 0;
    const stoppedCount = faultStat?.stoppedFaultCount ?? 0;
    const downtimeMinutes = faultStat?.downtimeMinutes ?? 0;
    const rateInfo = machineRateMap.get(machine.id) ?? {
      rate: fallbackOrgRate,
      usesOrgFallback: fallbackOrgRate > 0,
    };
    const costBreakdown = computeTotalMaintenanceCost({
      downtimeMinutes,
      hourlyRate: rateInfo.rate,
      partsCost: partsStat?.cost ?? 0,
    });

    totalDowntimeCost = roundCurrency(totalDowntimeCost + costBreakdown.downtimeCost);

    machineBreakdown.push({
      machineId: machine.id,
      code: machine.code,
      name: machine.name,
      location: machine.location,
      status: machine.status,
      criticality: machine.criticality,
      isArchived: machine.archivedAt !== null,
      faultCount,
      openFaultCount: machineOpenMap.get(machine.id) ?? 0,
      stoppedFaultCount: stoppedCount,
      downtimeMinutes,
      downtimeHours: costBreakdown.downtimeHours,
      hourlyRate: rateInfo.rate,
      usesOrgFallbackRate: rateInfo.usesOrgFallback,
      downtimeCost: costBreakdown.downtimeCost,
      partsCost: costBreakdown.partsCost,
      maintenanceLogCount: partsStat?.count ?? 0,
      totalCost: costBreakdown.totalCost,
    });
  }

  machineBreakdown.sort(
    (a, b) =>
      b.faultCount - a.faultCount ||
      b.downtimeMinutes - a.downtimeMinutes ||
      b.totalCost - a.totalCost ||
      a.code.localeCompare(b.code, "tr")
  );

  // Kategori dağılımı
  const categoryAccumulator = new Map<
    FaultCategory,
    { faultCount: number; downtimeMinutes: number }
  >();

  for (const row of categoryGroups) {
    const current = categoryAccumulator.get(row.category) ?? {
      faultCount: 0,
      downtimeMinutes: 0,
    };
    current.faultCount += row._count._all;
    if (row.machineStopped) {
      current.downtimeMinutes += row._sum.downtimeMinutes ?? 0;
    }
    categoryAccumulator.set(row.category, current);
  }

  const categoryDistribution: CategoryDistributionPoint[] = Array.from(
    categoryAccumulator.entries()
  )
    .map(([category, stat]) => ({
      category,
      label: FAULT_CATEGORY_LABELS[category],
      faultCount: stat.faultCount,
      sharePercent:
        periodFaultCount > 0 ? roundOne((stat.faultCount / periodFaultCount) * 100) : 0,
      downtimeMinutes: stat.downtimeMinutes,
      downtimeHours: roundTwo(stat.downtimeMinutes / 60),
    }))
    .sort(
      (a, b) =>
        b.faultCount - a.faultCount ||
        b.downtimeMinutes - a.downtimeMinutes ||
        a.label.localeCompare(b.label, "tr")
    );

  // Aylık duruş ve arıza serisi
  const monthlyDowntime: MonthlyDowntimePoint[] = monthBuckets.map((bucket, index) => {
    const bucketRows = monthlyGroupsList[index] ?? [];
    let faultCount = 0;
    let bucketStoppedCount = 0;
    let bucketDowntimeMinutes = 0;
    let bucketDowntimeCost = 0;

    for (const row of bucketRows) {
      faultCount += row._count._all;
      if (row.machineStopped) {
        const mins = row._sum.downtimeMinutes ?? 0;
        bucketStoppedCount += row._count._all;
        bucketDowntimeMinutes += mins;
        const rate = machineRateMap.get(row.machineId)?.rate ?? fallbackOrgRate;
        bucketDowntimeCost = roundTwo(bucketDowntimeCost + (mins / 60) * rate);
      }
    }

    return {
      monthKey: bucket.monthKey,
      label: bucket.label,
      fullLabel: bucket.fullLabel,
      faultCount,
      stoppedFaultCount: bucketStoppedCount,
      downtimeMinutes: bucketDowntimeMinutes,
      downtimeHours: roundTwo(bucketDowntimeMinutes / 60),
      downtimeCost: bucketDowntimeCost,
    };
  });

  const avgResolutionMinutes =
    resolutionAggregate._avg.downtimeMinutes !== null &&
    resolutionAggregate._avg.downtimeMinutes !== undefined
      ? Math.round(resolutionAggregate._avg.downtimeMinutes)
      : null;

  return {
    organizationName: organization?.name ?? "İşletme",
    organizationSector: organization?.sector ?? null,
    fromDateKey,
    toDateKey,
    generatedAt: new Date().toISOString(),
    kpis: {
      openFaultCount: periodOpenFaultCount,
      totalOrgOpenFaultCount,
      stoppedOpenFaultCount,
      periodFaultCount,
      resolvedFaultCount: resolutionAggregate._count._all,
      avgResolutionMinutes,
      stoppedFaultCount,
      totalDowntimeMinutes,
      totalDowntimeHours: roundTwo(totalDowntimeMinutes / 60),
      downtimeCost: totalDowntimeCost,
      partsCost,
      correctivePartsCost,
      preventivePartsCost,
      totalEstimatedCost: roundTwo(totalDowntimeCost + partsCost),
      organizationHourlyDowntimeCost: orgHourlyCost,
    },
    monthlyDowntime,
    machineBreakdown,
    categoryDistribution,
  };
}

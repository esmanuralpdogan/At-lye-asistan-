import {
  AiConfidenceLevel,
  FaultCategory,
  FaultPriority,
  FaultStatus,
  MaintenanceType,
  MediaType,
} from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import {
  MACHINE_HISTORY_DEFAULT_LIMIT,
  MACHINE_HISTORY_EXPORT_MAX_ROWS,
  MACHINE_HISTORY_PERIOD_DAYS,
  RECURRING_FAULT_THRESHOLD,
  RECURRING_FAULT_WINDOW_DAYS,
  type MachineHistoryFilterQuery,
  type MachineHistoryPageQuery,
} from "@/lib/validation/machine-history";
import type { TenantDb } from "@/server/tenant-db";

export type RecurringFaultPattern = {
  category: FaultCategory;
  count: number;
  windowDays: number;
  firstOccurredAt: string;
  lastOccurredAt: string;
};

export type MachineReliabilityMetrics = {
  totalFaultCount: number;
  last30DaysFaultCount: number;
  totalMaintenanceLogCount: number;
  totalDowntimeMinutes: number;
  averageDowntimeMinutes: number | null;
  totalLaborMinutes: number;
  totalMaintenanceCost: number | null;
  mtbfMinutes: number | null;
  firstFaultAt: string | null;
  lastFaultAt: string | null;
  recurringPatterns: RecurringFaultPattern[];
  hasRecurringFault: boolean;
};

export type MachineRecurringSummaryMap = Map<
  string,
  {
    hasRecurringFault: boolean;
    recurringCategoryCount: number;
    highestCount: number;
    topCategory: FaultCategory;
  }
>;

export type TimelineEventKind = "FAULT" | "RESOLUTION" | "MAINTENANCE";

export type SerializedFaultTimelineItem = {
  id: string;
  kind: "FAULT";
  occurredAt: string;
  faultId: string;
  title: string;
  description: string;
  category: FaultCategory;
  priority: FaultPriority;
  status: FaultStatus;
  machineStopped: boolean;
  isRecurring: boolean;
  downtimeMinutes: number | null;
  estimatedCost: number | null;
  resolvedAt: string | null;
  closedAt: string | null;
  reportedByName: string;
  assignedToName: string | null;
  photoCount: number;
  aiConfidenceLevel: AiConfidenceLevel | null;
};

export type SerializedMaintenanceTimelineItem = {
  id: string;
  kind: "RESOLUTION" | "MAINTENANCE";
  occurredAt: string;
  maintenanceLogId: string;
  maintenanceType: MaintenanceType;
  summary: string;
  details: string | null;
  replacedParts: string | null;
  durationMinutes: number;
  cost: number | null;
  performedByName: string;
  faultId: string | null;
  faultTitle: string | null;
  faultCategory: FaultCategory | null;
  planTitle: string | null;
};

export type SerializedTimelineItem =
  | SerializedFaultTimelineItem
  | SerializedMaintenanceTimelineItem;

export type MachineTimelinePageResult = {
  items: SerializedTimelineItem[];
  totalCount: number;
  faultCount: number;
  maintenanceLogCount: number;
  hasMore: boolean;
  nextFaultOffset: number;
  nextLogOffset: number;
  recurringCategories: FaultCategory[];
};

function getRecurringWindowStart(now = new Date()): Date {
  return new Date(now.getTime() - RECURRING_FAULT_WINDOW_DAYS * 24 * 60 * 60 * 1000);
}

function getPeriodStartDate(
  period: MachineHistoryFilterQuery["donem"],
  now = new Date()
): Date | null {
  if (period === "tumu") {
    return null;
  }
  const days = MACHINE_HISTORY_PERIOD_DAYS[period];
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

function decimalToNumber(
  value: { toNumber(): number } | number | null | undefined
): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const num = typeof value === "number" ? value : value.toNumber();
  return Number.isFinite(num) ? num : null;
}

/**
 * Veritabanında GROUP BY + HAVING ile aynı makine ve kategoride
 * son 30 günde 3 veya daha fazla arıza oluşan örüntüleri yakalar.
 */
export async function getMachineRecurringFaultPatterns(
  tenantDb: TenantDb,
  machineId: string,
  now = new Date()
): Promise<RecurringFaultPattern[]> {
  const windowStart = getRecurringWindowStart(now);

  const grouped = await tenantDb.fault.groupBy({
    by: ["category"],
    where: {
      machineId,
      category: { not: FaultCategory.OTHER },
      startedAt: { gte: windowStart },
    },
    _count: {
      id: true,
    },
    _min: {
      startedAt: true,
    },
    _max: {
      startedAt: true,
    },
    having: {
      id: {
        _count: {
          gte: RECURRING_FAULT_THRESHOLD,
        },
      },
    },
    orderBy: {
      category: "asc",
    },
  });

  return grouped
    .map((row) => ({
      category: row.category,
      count: row._count.id,
      windowDays: RECURRING_FAULT_WINDOW_DAYS,
      firstOccurredAt: (row._min.startedAt ?? windowStart).toISOString(),
      lastOccurredAt: (row._max.startedAt ?? now).toISOString(),
    }))
    .sort((a, b) => b.count - a.count || b.lastOccurredAt.localeCompare(a.lastOccurredAt));
}

/**
 * Makine listesi için tek bir veritabanı `groupBy` sorgusuyla (N+1 olmadan)
 * tekrar eden arızası olan makineleri döndürür.
 */
export async function getRecurringFaultSummaryByMachineIds(
  tenantDb: TenantDb,
  machineIds: readonly string[],
  now = new Date()
): Promise<MachineRecurringSummaryMap> {
  const summary: MachineRecurringSummaryMap = new Map();
  if (machineIds.length === 0) {
    return summary;
  }

  const windowStart = getRecurringWindowStart(now);
  const grouped = await tenantDb.fault.groupBy({
    by: ["machineId", "category"],
    where: {
      machineId: { in: [...machineIds] },
      category: { not: FaultCategory.OTHER },
      startedAt: { gte: windowStart },
    },
    _count: {
      id: true,
    },
    having: {
      id: {
        _count: {
          gte: RECURRING_FAULT_THRESHOLD,
        },
      },
    },
    orderBy: [{ machineId: "asc" }, { category: "asc" }],
  });

  for (const row of grouped) {
    const count = row._count.id;
    const existing = summary.get(row.machineId);
    if (!existing) {
      summary.set(row.machineId, {
        hasRecurringFault: true,
        recurringCategoryCount: 1,
        highestCount: count,
        topCategory: row.category,
      });
    } else {
      existing.recurringCategoryCount += 1;
      if (count > existing.highestCount) {
        existing.highestCount = count;
        existing.topCategory = row.category;
      }
    }
  }

  return summary;
}

/**
 * Yeni arıza eklendiğinde veya kategori güncellendiğinde aynı makine ve kategoride
 * son 30 günde 3+ arıza varsa `isRecurring` alanını çift yönlü olarak güncel tutar.
 * Sınıflandırılmamış (`OTHER`) arızalar yanlış pozitif üretmemesi için hariç tutulur.
 */
export async function syncRecurringFaultFlagsForMachineCategory(
  tenantDb: TenantDb,
  machineId: string,
  category: FaultCategory,
  now = new Date()
): Promise<boolean> {
  const windowStart = getRecurringWindowStart(now);

  if (category === FaultCategory.OTHER) {
    await tenantDb.fault.updateMany({
      where: {
        machineId,
        category: FaultCategory.OTHER,
        startedAt: { gte: windowStart },
        isRecurring: true,
      },
      data: {
        isRecurring: false,
      },
    });
    return false;
  }

  const countInWindow = await tenantDb.fault.count({
    where: {
      machineId,
      category,
      startedAt: { gte: windowStart },
    },
  });

  if (countInWindow >= RECURRING_FAULT_THRESHOLD) {
    await tenantDb.fault.updateMany({
      where: {
        machineId,
        category,
        startedAt: { gte: windowStart },
        isRecurring: false,
      },
      data: {
        isRecurring: true,
      },
    });
    return true;
  }

  await tenantDb.fault.updateMany({
    where: {
      machineId,
      category,
      startedAt: { gte: windowStart },
      isRecurring: true,
    },
    data: {
      isRecurring: false,
    },
  });

  return false;
}

/**
 * Makinenin basit MTBF (Ortalama Arızalar Arası Süre), duruş özeti ve
 * tekrar eden arıza örüntülerini veritabanı toplama (aggregate/groupBy) sorgularıyla hesaplar.
 *
 * Matematiksel doğrulama:
 * Sıralı arıza başlangıçları t_1 <= t_2 <= ... <= t_N için ardışık aralıkların ortalaması
 * (1 / (N - 1)) * Σ(t_{i+1} - t_i) = (max(t) - min(t)) / (N - 1) olduğundan,
 * tüm satırları JS'e çekmeden tek bir PostgreSQL `aggregate` sorgusuyla kesin sonuç alınır.
 */
export async function getMachineReliabilityMetrics(
  tenantDb: TenantDb,
  machineId: string,
  now = new Date()
): Promise<MachineReliabilityMetrics> {
  const windowStart = getRecurringWindowStart(now);

  const [
    faultAggregate,
    stoppedDowntimeAggregate,
    last30DaysFaultCount,
    maintenanceAggregate,
    recurringPatterns,
  ] = await Promise.all([
    tenantDb.fault.aggregate({
      where: { machineId },
      _count: { _all: true },
      _min: { startedAt: true },
      _max: { startedAt: true },
    }),
    tenantDb.fault.aggregate({
      where: { machineId, machineStopped: true },
      _sum: { downtimeMinutes: true },
      _avg: { downtimeMinutes: true },
    }),
    tenantDb.fault.count({
      where: {
        machineId,
        startedAt: { gte: windowStart },
      },
    }),
    tenantDb.maintenanceLog.aggregate({
      where: { machineId },
      _count: { _all: true },
      _sum: {
        durationMinutes: true,
        cost: true,
      },
    }),
    getMachineRecurringFaultPatterns(tenantDb, machineId, now),
  ]);

  const totalFaultCount = faultAggregate._count._all;
  const firstFaultAt = faultAggregate._min.startedAt;
  const lastFaultAt = faultAggregate._max.startedAt;

  let mtbfMinutes: number | null = null;
  if (totalFaultCount >= 2 && firstFaultAt && lastFaultAt) {
    const spanMinutes = (lastFaultAt.getTime() - firstFaultAt.getTime()) / 60_000;
    mtbfMinutes = Math.max(0, Math.round(spanMinutes / (totalFaultCount - 1)));
  }

  const averageDowntimeMinutes =
    stoppedDowntimeAggregate._avg.downtimeMinutes !== null &&
    stoppedDowntimeAggregate._avg.downtimeMinutes !== undefined
      ? Math.round(stoppedDowntimeAggregate._avg.downtimeMinutes)
      : null;

  return {
    totalFaultCount,
    last30DaysFaultCount,
    totalMaintenanceLogCount: maintenanceAggregate._count._all,
    totalDowntimeMinutes: stoppedDowntimeAggregate._sum.downtimeMinutes ?? 0,
    averageDowntimeMinutes,
    totalLaborMinutes: maintenanceAggregate._sum.durationMinutes ?? 0,
    totalMaintenanceCost: decimalToNumber(maintenanceAggregate._sum.cost),
    mtbfMinutes,
    firstFaultAt: firstFaultAt ? firstFaultAt.toISOString() : null,
    lastFaultAt: lastFaultAt ? lastFaultAt.toISOString() : null,
    recurringPatterns,
    hasRecurringFault: recurringPatterns.length > 0,
  };
}

function buildTimelineWhereClauses(
  machineId: string,
  filter: MachineHistoryFilterQuery,
  recurringCategories: readonly FaultCategory[],
  now: Date
): {
  includeFaults: boolean;
  includeLogs: boolean;
  faultWhere: Prisma.FaultWhereInput;
  logWhere: Prisma.MaintenanceLogWhereInput;
} {
  const periodStart = getPeriodStartDate(filter.donem, now);
  const windowStart = getRecurringWindowStart(now);

  const includeFaults = filter.tur === "tumu" || filter.tur === "ariza";
  const includeLogs =
    !filter.tekrar &&
    (filter.tur === "tumu" || filter.tur === "cozum" || filter.tur === "bakim");

  // Fault filtresi
  const faultConditions: Prisma.FaultWhereInput[] = [{ machineId }];

  if (periodStart) {
    faultConditions.push({ startedAt: { gte: periodStart } });
  }

  if (filter.kategori) {
    faultConditions.push({ category: filter.kategori });
  }

  if (filter.tekrar) {
    if (recurringCategories.length > 0) {
      faultConditions.push({
        OR: [
          { isRecurring: true },
          {
            category: { in: [...recurringCategories] },
            startedAt: { gte: windowStart },
          },
        ],
      });
    } else {
      faultConditions.push({ isRecurring: true });
    }
  }

  if (filter.q) {
    faultConditions.push({
      OR: [
        { title: { contains: filter.q, mode: "insensitive" } },
        { description: { contains: filter.q, mode: "insensitive" } },
        { reportedBy: { fullName: { contains: filter.q, mode: "insensitive" } } },
        { assignedTo: { fullName: { contains: filter.q, mode: "insensitive" } } },
      ],
    });
  }

  // MaintenanceLog filtresi
  const logConditions: Prisma.MaintenanceLogWhereInput[] = [{ machineId }];

  if (periodStart) {
    logConditions.push({ performedAt: { gte: periodStart } });
  }

  if (filter.tur === "cozum") {
    logConditions.push({
      OR: [{ type: MaintenanceType.CORRECTIVE }, { faultId: { not: null } }],
    });
  } else if (filter.tur === "bakim") {
    logConditions.push({
      AND: [{ type: { not: MaintenanceType.CORRECTIVE } }, { faultId: null }],
    });
  }

  if (filter.kategori) {
    logConditions.push({
      fault: {
        is: {
          category: filter.kategori,
        },
      },
    });
  }

  if (filter.q) {
    logConditions.push({
      OR: [
        { summary: { contains: filter.q, mode: "insensitive" } },
        { details: { contains: filter.q, mode: "insensitive" } },
        { replacedParts: { contains: filter.q, mode: "insensitive" } },
        { performedBy: { fullName: { contains: filter.q, mode: "insensitive" } } },
        { fault: { is: { title: { contains: filter.q, mode: "insensitive" } } } },
        { plan: { is: { title: { contains: filter.q, mode: "insensitive" } } } },
      ],
    });
  }

  return {
    includeFaults,
    includeLogs,
    faultWhere: faultConditions.length === 1 ? faultConditions[0] : { AND: faultConditions },
    logWhere: logConditions.length === 1 ? logConditions[0] : { AND: logConditions },
  };
}

function classifyMaintenanceLogKind(
  type: MaintenanceType,
  faultId: string | null
): "RESOLUTION" | "MAINTENANCE" {
  if (type === MaintenanceType.CORRECTIVE || faultId !== null) {
    return "RESOLUTION";
  }
  return "MAINTENANCE";
}

function compareTimelineEntriesDesc(
  a: { occurredAt: string; id: string },
  b: { occurredAt: string; id: string }
): number {
  const timeDiff = Date.parse(b.occurredAt) - Date.parse(a.occurredAt);
  if (timeDiff !== 0) {
    return timeDiff;
  }
  return b.id.localeCompare(a.id);
}

/**
 * Makinenin birleşik bakım ve arıza zaman çizelgesini (Arıza + Çözüm + Bakım)
 * iki sıralı veritabanı akışından kesin ofset (merge-stream) yöntemiyle sayfalı olarak getirir.
 */
export async function getMachineTimelinePage(
  tenantDb: TenantDb,
  machineId: string,
  query: Partial<MachineHistoryPageQuery> & MachineHistoryFilterQuery,
  precomputedRecurringCategories?: readonly FaultCategory[]
): Promise<MachineTimelinePageResult> {
  const now = new Date();
  const limit = query.limit ?? MACHINE_HISTORY_DEFAULT_LIMIT;
  const faultOffset = query.faultOffset ?? 0;
  const logOffset = query.logOffset ?? 0;

  const recurringCategories =
    precomputedRecurringCategories !== undefined
      ? [...precomputedRecurringCategories]
      : (await getMachineRecurringFaultPatterns(tenantDb, machineId, now)).map(
          (pattern) => pattern.category
        );

  const recurringCategorySet = new Set<FaultCategory>(recurringCategories);
  const windowStartMs = getRecurringWindowStart(now).getTime();

  const { includeFaults, includeLogs, faultWhere, logWhere } = buildTimelineWhereClauses(
    machineId,
    query,
    recurringCategories,
    now
  );

  const fetchWindow = limit + 1;

  const [faultCount, maintenanceLogCount, faultRows, logRows] = await Promise.all([
    includeFaults ? tenantDb.fault.count({ where: faultWhere }) : Promise.resolve(0),
    includeLogs ? tenantDb.maintenanceLog.count({ where: logWhere }) : Promise.resolve(0),
    includeFaults
      ? tenantDb.fault.findMany({
          where: faultWhere,
          orderBy: [{ startedAt: "desc" }, { id: "desc" }],
          skip: faultOffset,
          take: fetchWindow,
          select: {
            id: true,
            title: true,
            description: true,
            category: true,
            priority: true,
            status: true,
            machineStopped: true,
            isRecurring: true,
            startedAt: true,
            resolvedAt: true,
            closedAt: true,
            downtimeMinutes: true,
            estimatedCost: true,
            reportedBy: {
              select: { fullName: true },
            },
            assignedTo: {
              select: { fullName: true },
            },
            _count: {
              select: {
                media: {
                  where: { type: MediaType.IMAGE },
                },
              },
            },
            aiAnalysis: {
              select: { confidenceLevel: true },
            },
          },
        })
      : Promise.resolve([]),
    includeLogs
      ? tenantDb.maintenanceLog.findMany({
          where: logWhere,
          orderBy: [{ performedAt: "desc" }, { id: "desc" }],
          skip: logOffset,
          take: fetchWindow,
          select: {
            id: true,
            type: true,
            summary: true,
            details: true,
            replacedParts: true,
            durationMinutes: true,
            cost: true,
            performedAt: true,
            performedBy: {
              select: { fullName: true },
            },
            faultId: true,
            fault: {
              select: {
                title: true,
                category: true,
              },
            },
            plan: {
              select: {
                title: true,
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const serializedFaults: SerializedFaultTimelineItem[] = faultRows.map((row) => {
    const isWithinActiveRecurringPattern =
      recurringCategorySet.has(row.category) && row.startedAt.getTime() >= windowStartMs;

    return {
      id: `fault:${row.id}`,
      kind: "FAULT",
      occurredAt: row.startedAt.toISOString(),
      faultId: row.id,
      title: row.title,
      description: row.description,
      category: row.category,
      priority: row.priority,
      status: row.status,
      machineStopped: row.machineStopped,
      isRecurring: row.isRecurring || isWithinActiveRecurringPattern,
      downtimeMinutes: row.downtimeMinutes,
      estimatedCost: decimalToNumber(row.estimatedCost),
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      closedAt: row.closedAt ? row.closedAt.toISOString() : null,
      reportedByName: row.reportedBy.fullName,
      assignedToName: row.assignedTo?.fullName ?? null,
      photoCount: row._count.media,
      aiConfidenceLevel: row.aiAnalysis?.confidenceLevel ?? null,
    };
  });

  const serializedLogs: SerializedMaintenanceTimelineItem[] = logRows.map((row) => ({
    id: `log:${row.id}`,
    kind: classifyMaintenanceLogKind(row.type, row.faultId),
    occurredAt: row.performedAt.toISOString(),
    maintenanceLogId: row.id,
    maintenanceType: row.type,
    summary: row.summary,
    details: row.details,
    replacedParts: row.replacedParts,
    durationMinutes: row.durationMinutes,
    cost: decimalToNumber(row.cost),
    performedByName: row.performedBy.fullName,
    faultId: row.faultId,
    faultTitle: row.fault?.title ?? null,
    faultCategory: row.fault?.category ?? null,
    planTitle: row.plan?.title ?? null,
  }));

  const merged: SerializedTimelineItem[] = [...serializedFaults, ...serializedLogs].sort(
    compareTimelineEntriesDesc
  );

  const pageItems = merged.slice(0, limit);
  const consumedFaults = pageItems.filter((item) => item.kind === "FAULT").length;
  const consumedLogs = pageItems.length - consumedFaults;

  const nextFaultOffset = faultOffset + consumedFaults;
  const nextLogOffset = logOffset + consumedLogs;
  const totalCount = faultCount + maintenanceLogCount;
  const hasMore = nextFaultOffset + nextLogOffset < totalCount;

  return {
    items: pageItems,
    totalCount,
    faultCount,
    maintenanceLogCount,
    hasMore,
    nextFaultOffset,
    nextLogOffset,
    recurringCategories,
  };
}

/**
 * CSV dışa aktarımı için filtreli makine geçmişini üst satır sınırı ile getirir.
 */
export async function getMachineHistoryRowsForCsv(
  tenantDb: TenantDb,
  machineId: string,
  filter: MachineHistoryFilterQuery
): Promise<{ items: SerializedTimelineItem[]; truncated: boolean }> {
  const page = await getMachineTimelinePage(tenantDb, machineId, {
    ...filter,
    faultOffset: 0,
    logOffset: 0,
    limit: MACHINE_HISTORY_EXPORT_MAX_ROWS,
  });

  return {
    items: page.items,
    truncated: page.totalCount > MACHINE_HISTORY_EXPORT_MAX_ROWS || page.hasMore,
  };
}

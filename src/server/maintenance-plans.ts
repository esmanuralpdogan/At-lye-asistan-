import type { Prisma } from "@/generated/prisma/client";
import { MaintenanceType } from "@/generated/prisma/enums";
import {
  addDays,
  computePlanDueState,
  DEFAULT_UPCOMING_THRESHOLD_DAYS,
  toIstanbulDateKey,
  type MaintenancePlanDueStatus,
} from "@/lib/maintenance-schedule";
import type { MaintenancePlanFilterInput } from "@/lib/validation/maintenance-plans";
import type { TenantDb } from "@/server/tenant-db";

export const MAINTENANCE_PLANS_PAGE_SIZE = 15;

export type MaintenancePlanListItem = {
  id: string;
  machineId: string;
  machineCode: string;
  machineName: string;
  machineLocation: string | null;
  machineArchived: boolean;
  title: string;
  description: string | null;
  intervalDays: number;
  lastCompletedAt: string | null;
  nextDueAt: string;
  isActive: boolean;
  dueStatus: MaintenancePlanDueStatus;
  daysUntilDue: number;
  overdueDays: number;
  completedLogCount: number;
  updatedAt: string;
};

export type MaintenancePlanSummary = {
  overdueCount: number;
  upcomingCount: number;
  activeCount: number;
  completedThisMonthCount: number;
  upcomingThresholdDays: number;
};

export type MaintenancePlanListResult = {
  items: MaintenancePlanListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  summary: MaintenancePlanSummary;
};

export type MaintenanceMachineOption = {
  id: string;
  code: string;
  name: string;
  location: string | null;
};

function getIstanbulDayBoundaryUtc(now: Date): {
  startOfToday: Date;
  endOfToday: Date;
  startOfMonth: Date;
} {
  const todayKey = toIstanbulDateKey(now);
  const monthPrefix = todayKey.slice(0, 7);
  return {
    startOfToday: new Date(`${todayKey}T00:00:00+03:00`),
    endOfToday: new Date(`${todayKey}T23:59:59.999+03:00`),
    startOfMonth: new Date(`${monthPrefix}-01T00:00:00+03:00`),
  };
}

function serializePlan(
  row: {
    id: string;
    machineId: string;
    title: string;
    description: string | null;
    intervalDays: number;
    lastCompletedAt: Date | null;
    nextDueAt: Date;
    isActive: boolean;
    updatedAt: Date;
    machine: {
      code: string;
      name: string;
      location: string | null;
      archivedAt: Date | null;
    };
    _count: {
      logs: number;
    };
  },
  upcomingThresholdDays: number,
  now: Date
): MaintenancePlanListItem {
  const due = computePlanDueState(
    row.nextDueAt,
    row.isActive,
    upcomingThresholdDays,
    now
  );

  return {
    id: row.id,
    machineId: row.machineId,
    machineCode: row.machine.code,
    machineName: row.machine.name,
    machineLocation: row.machine.location,
    machineArchived: row.machine.archivedAt !== null,
    title: row.title,
    description: row.description,
    intervalDays: row.intervalDays,
    lastCompletedAt: row.lastCompletedAt ? row.lastCompletedAt.toISOString() : null,
    nextDueAt: row.nextDueAt.toISOString(),
    isActive: row.isActive,
    dueStatus: due.status,
    daysUntilDue: due.daysUntilDue,
    overdueDays: due.overdueDays,
    completedLogCount: row._count.logs,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Bakım planları özet sayaçlarını veritabanında tek paralel turda (aggregate/count) hesaplar.
 */
export async function getMaintenancePlanSummary(
  tenantDb: TenantDb,
  upcomingThresholdDays = DEFAULT_UPCOMING_THRESHOLD_DAYS
): Promise<MaintenancePlanSummary> {
  const now = new Date();
  const { startOfToday, endOfToday, startOfMonth } = getIstanbulDayBoundaryUtc(now);
  const upcomingEnd = addDays(endOfToday, upcomingThresholdDays);

  const [overdueCount, upcomingCount, activeCount, completedThisMonthCount] =
    await Promise.all([
      tenantDb.maintenancePlan.count({
        where: {
          isActive: true,
          machine: { archivedAt: null },
          nextDueAt: { lt: startOfToday },
        },
      }),
      tenantDb.maintenancePlan.count({
        where: {
          isActive: true,
          machine: { archivedAt: null },
          nextDueAt: {
            gte: startOfToday,
            lte: upcomingEnd,
          },
        },
      }),
      tenantDb.maintenancePlan.count({
        where: {
          isActive: true,
          machine: { archivedAt: null },
        },
      }),
      tenantDb.maintenanceLog.count({
        where: {
          type: MaintenanceType.PREVENTIVE,
          performedAt: { gte: startOfMonth },
        },
      }),
    ]);

  return {
    overdueCount,
    upcomingCount,
    activeCount,
    completedThisMonthCount,
    upcomingThresholdDays,
  };
}

/**
 * Filtrelenmiş ve sayfalanmış periyodik bakım planları listesi.
 * Varsayılan sıralama: aktif ve gecikenler / en yakın sonraki bakım tarihi en üstte.
 */
export async function listMaintenancePlans(
  tenantDb: TenantDb,
  filter: MaintenancePlanFilterInput,
  upcomingThresholdDays = DEFAULT_UPCOMING_THRESHOLD_DAYS
): Promise<MaintenancePlanListResult> {
  const now = new Date();
  const { startOfToday, endOfToday } = getIstanbulDayBoundaryUtc(now);
  const upcomingEnd = addDays(endOfToday, upcomingThresholdDays);

  const conditions: Prisma.MaintenancePlanWhereInput[] = [];

  if (filter.makine) {
    conditions.push({ machineId: filter.makine });
  }

  if (filter.q) {
    conditions.push({
      OR: [
        { title: { contains: filter.q, mode: "insensitive" } },
        { description: { contains: filter.q, mode: "insensitive" } },
        { machine: { name: { contains: filter.q, mode: "insensitive" } } },
        { machine: { code: { contains: filter.q, mode: "insensitive" } } },
      ],
    });
  }

  switch (filter.durum) {
    case "overdue":
      conditions.push({
        isActive: true,
        machine: { archivedAt: null },
        nextDueAt: { lt: startOfToday },
      });
      break;
    case "upcoming":
      conditions.push({
        isActive: true,
        machine: { archivedAt: null },
        nextDueAt: {
          gte: startOfToday,
          lte: upcomingEnd,
        },
      });
      break;
    case "scheduled":
      conditions.push({
        isActive: true,
        machine: { archivedAt: null },
        nextDueAt: { gt: upcomingEnd },
      });
      break;
    case "inactive":
      conditions.push({
        isActive: false,
      });
      break;
    case "all":
    default:
      conditions.push({
        machine: { archivedAt: null },
      });
      break;
  }

  const where: Prisma.MaintenancePlanWhereInput =
    conditions.length > 0 ? { AND: conditions } : {};

  const skip = (filter.sayfa - 1) * MAINTENANCE_PLANS_PAGE_SIZE;

  const [totalCount, rows, summary] = await Promise.all([
    tenantDb.maintenancePlan.count({ where }),
    tenantDb.maintenancePlan.findMany({
      where,
      orderBy: [{ isActive: "desc" }, { nextDueAt: "asc" }, { createdAt: "desc" }],
      skip,
      take: MAINTENANCE_PLANS_PAGE_SIZE,
      select: {
        id: true,
        machineId: true,
        title: true,
        description: true,
        intervalDays: true,
        lastCompletedAt: true,
        nextDueAt: true,
        isActive: true,
        updatedAt: true,
        machine: {
          select: {
            code: true,
            name: true,
            location: true,
            archivedAt: true,
          },
        },
        _count: {
          select: {
            logs: true,
          },
        },
      },
    }),
    getMaintenancePlanSummary(tenantDb, upcomingThresholdDays),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / MAINTENANCE_PLANS_PAGE_SIZE));

  return {
    items: rows.map((row) => serializePlan(row, upcomingThresholdDays, now)),
    totalCount,
    page: Math.min(filter.sayfa, totalPages),
    pageSize: MAINTENANCE_PLANS_PAGE_SIZE,
    totalPages,
    summary,
  };
}

/**
 * Tek bir makinenin periyodik bakım planlarını döndürür (Makine Kartı için).
 */
export async function listMaintenancePlansForMachine(
  tenantDb: TenantDb,
  machineId: string,
  upcomingThresholdDays = DEFAULT_UPCOMING_THRESHOLD_DAYS
): Promise<MaintenancePlanListItem[]> {
  const now = new Date();
  const rows = await tenantDb.maintenancePlan.findMany({
    where: { machineId },
    orderBy: [{ isActive: "desc" }, { nextDueAt: "asc" }],
    take: 30,
    select: {
      id: true,
      machineId: true,
      title: true,
      description: true,
      intervalDays: true,
      lastCompletedAt: true,
      nextDueAt: true,
      isActive: true,
      updatedAt: true,
      machine: {
        select: {
          code: true,
          name: true,
          location: true,
          archivedAt: true,
        },
      },
      _count: {
        select: {
          logs: true,
        },
      },
    },
  });

  return rows.map((row) => serializePlan(row, upcomingThresholdDays, now));
}

/**
 * Plan oluşturma/filtreleme seçicileri için aktif (arşivlenmemiş) makineleri döndürür.
 */
export async function listActiveMachineOptionsForMaintenance(
  tenantDb: TenantDb
): Promise<MaintenanceMachineOption[]> {
  return tenantDb.machine.findMany({
    where: { archivedAt: null },
    orderBy: [{ code: "asc" }, { name: "asc" }],
    select: {
      id: true,
      code: true,
      name: true,
      location: true,
    },
  });
}

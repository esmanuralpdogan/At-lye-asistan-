import {
  FaultCategory,
  FaultStatus,
  MachineCriticality,
  MachineStatus,
} from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import {
  machineIdSchema,
  type MachineArchiveFilter,
  type MachineListQuery,
  type MachineSortOption,
} from "@/lib/validation/machines";
import { qrTokenSchema } from "@/lib/validation/qr";
import {
  getMachineRecurringFaultPatterns,
  getRecurringFaultSummaryByMachineIds,
} from "@/server/machine-history";
import { getQrTokenVersionTag } from "@/server/qr-tokens";
import type { TenantDb } from "@/server/tenant-db";

export const MACHINE_PAGE_SIZE = 12;

const OPEN_FAULT_STATUSES: FaultStatus[] = [
  FaultStatus.OPEN,
  FaultStatus.INVESTIGATING,
  FaultStatus.IN_PROGRESS,
];

export type SerializedMachineListItem = {
  id: string;
  code: string;
  name: string;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  location: string | null;
  status: MachineStatus;
  criticality: MachineCriticality;
  hourlyDowntimeCost: number | null;
  installedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  openFaultCount: number;
  hasRecurringFault: boolean;
  recurringFaultHighestCount: number;
  recurringFaultTopCategory: FaultCategory | null;
};

export type SerializedMachineDetail = SerializedMachineListItem & {
  qrToken: string;
  qrVersionTag: string;
  updatedAt: string;
  organizationHourlyDowntimeCost: number | null;
  totalFaultCount: number;
  maintenanceLogCount: number;
  activePlanCount: number;
};

export type SerializedMachineQrScanSummary = {
  id: string;
  code: string;
  name: string;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  location: string | null;
  status: MachineStatus;
  criticality: MachineCriticality;
  archivedAt: string | null;
  openFaultCount: number;
  maintenanceLogCount: number;
  hasRecurringFault: boolean;
  recurringFaultHighestCount: number;
  recurringFaultTopCategory: FaultCategory | null;
};

export type SerializedMachineQrLabelItem = {
  id: string;
  code: string;
  name: string;
  brand: string | null;
  model: string | null;
  location: string | null;
  qrToken: string;
  status: MachineStatus;
  criticality: MachineCriticality;
  archivedAt: string | null;
};

export type MachineInventorySummary = {
  activeTotal: number;
  attentionCount: number;
  criticalCount: number;
  archivedTotal: number;
};

export type MachineInventoryPageResult = {
  machines: SerializedMachineListItem[];
  totalFilteredCount: number;
  totalPages: number;
  currentPage: number;
  effectiveArchiveFilter: MachineArchiveFilter;
  effectiveSort: MachineSortOption;
  summary: MachineInventorySummary;
};

function decimalToNumber(value: { toNumber(): number } | number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return typeof value === "number" ? value : value.toNumber();
}

function buildOrderBy(sort: MachineSortOption): Prisma.MachineOrderByWithRelationInput[] {
  switch (sort) {
    case "name_asc":
      return [{ name: "asc" }, { code: "asc" }];
    case "name_desc":
      return [{ name: "desc" }, { code: "desc" }];
    case "criticality_desc":
      return [{ criticality: "desc" }, { name: "asc" }];
    case "cost_desc":
      return [{ hourlyDowntimeCost: { sort: "desc", nulls: "last" } }, { name: "asc" }];
    case "newest":
    default:
      return [{ createdAt: "desc" }];
  }
}

export async function getMachineInventoryPageData(
  tenantDb: TenantDb,
  query: MachineListQuery,
  isAdmin: boolean
): Promise<MachineInventoryPageResult> {
  const effectiveArchiveFilter: MachineArchiveFilter = isAdmin ? (query.arsiv ?? "active") : "active";
  const effectiveSort: MachineSortOption = query.sira ?? "newest";

  const where: Prisma.MachineWhereInput = {};

  if (effectiveArchiveFilter === "active") {
    where.archivedAt = null;
  } else if (effectiveArchiveFilter === "archived") {
    where.archivedAt = { not: null };
  }

  if (query.durum) {
    where.status = query.durum;
  }

  if (query.kritiklik) {
    where.criticality = query.kritiklik;
  }

  if (query.q) {
    where.OR = [
      { name: { contains: query.q, mode: "insensitive" } },
      { code: { contains: query.q, mode: "insensitive" } },
      { serialNumber: { contains: query.q, mode: "insensitive" } },
      { brand: { contains: query.q, mode: "insensitive" } },
      { model: { contains: query.q, mode: "insensitive" } },
      { location: { contains: query.q, mode: "insensitive" } },
    ];
  }

  const [
    totalFilteredCount,
    activeTotal,
    attentionCount,
    criticalCount,
    archivedTotal,
  ] = await Promise.all([
    tenantDb.machine.count({ where }),
    tenantDb.machine.count({ where: { archivedAt: null } }),
    tenantDb.machine.count({
      where: {
        archivedAt: null,
        status: { in: [MachineStatus.FAULTY, MachineStatus.IN_MAINTENANCE] },
      },
    }),
    tenantDb.machine.count({
      where: {
        archivedAt: null,
        criticality: MachineCriticality.CRITICAL,
      },
    }),
    isAdmin ? tenantDb.machine.count({ where: { archivedAt: { not: null } } }) : Promise.resolve(0),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalFilteredCount / MACHINE_PAGE_SIZE));
  const currentPage = Math.min(query.sayfa, totalPages);

  const rows = await tenantDb.machine.findMany({
    where,
    orderBy: buildOrderBy(effectiveSort),
    skip: (currentPage - 1) * MACHINE_PAGE_SIZE,
    take: MACHINE_PAGE_SIZE,
    select: {
      id: true,
      code: true,
      name: true,
      brand: true,
      model: true,
      serialNumber: true,
      location: true,
      qrToken: true,
      status: true,
      criticality: true,
      hourlyDowntimeCost: true,
      installedAt: true,
      archivedAt: true,
      createdAt: true,
      _count: {
        select: {
          faults: {
            where: {
              status: { in: OPEN_FAULT_STATUSES },
            },
          },
        },
      },
    },
  });

  const recurringMap = await getRecurringFaultSummaryByMachineIds(
    tenantDb,
    rows.map((row) => row.id)
  );

  const machines: SerializedMachineListItem[] = rows.map((row) => {
    const recurringInfo = recurringMap.get(row.id);
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      brand: row.brand,
      model: row.model,
      serialNumber: row.serialNumber,
      location: row.location,
      status: row.status,
      criticality: row.criticality,
      hourlyDowntimeCost: decimalToNumber(row.hourlyDowntimeCost),
      installedAt: row.installedAt ? row.installedAt.toISOString() : null,
      archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      openFaultCount: row._count.faults,
      hasRecurringFault: recurringInfo?.hasRecurringFault ?? false,
      recurringFaultHighestCount: recurringInfo?.highestCount ?? 0,
      recurringFaultTopCategory: recurringInfo?.topCategory ?? null,
    };
  });

  return {
    machines,
    totalFilteredCount,
    totalPages,
    currentPage,
    effectiveArchiveFilter,
    effectiveSort,
    summary: {
      activeTotal,
      attentionCount,
      criticalCount,
      archivedTotal,
    },
  };
}

export async function getMachineDetailById(
  tenantDb: TenantDb,
  rawMachineId: string
): Promise<SerializedMachineDetail | null> {
  const parsedId = machineIdSchema.safeParse(rawMachineId);
  if (!parsedId.success) {
    return null;
  }

  const machine = await tenantDb.machine.findUnique({
    where: { id: parsedId.data },
    select: {
      id: true,
      code: true,
      name: true,
      brand: true,
      model: true,
      serialNumber: true,
      location: true,
      qrToken: true,
      status: true,
      criticality: true,
      hourlyDowntimeCost: true,
      installedAt: true,
      archivedAt: true,
      createdAt: true,
      updatedAt: true,
      organization: {
        select: {
          hourlyDowntimeCost: true,
        },
      },
      _count: {
        select: {
          faults: true,
          maintenanceLogs: true,
          maintenancePlans: {
            where: { isActive: true },
          },
        },
      },
    },
  });

  if (!machine) {
    return null;
  }

  const [openFaultCount, recurringPatterns] = await Promise.all([
    tenantDb.fault.count({
      where: {
        machineId: machine.id,
        status: { in: OPEN_FAULT_STATUSES },
      },
    }),
    getMachineRecurringFaultPatterns(tenantDb, machine.id),
  ]);

  const topRecurring = recurringPatterns[0] ?? null;

  return {
    id: machine.id,
    code: machine.code,
    name: machine.name,
    brand: machine.brand,
    model: machine.model,
    serialNumber: machine.serialNumber,
    location: machine.location,
    qrToken: machine.qrToken,
    qrVersionTag: getQrTokenVersionTag(machine.qrToken),
    status: machine.status,
    criticality: machine.criticality,
    hourlyDowntimeCost: decimalToNumber(machine.hourlyDowntimeCost),
    organizationHourlyDowntimeCost: decimalToNumber(machine.organization.hourlyDowntimeCost),
    installedAt: machine.installedAt ? machine.installedAt.toISOString() : null,
    archivedAt: machine.archivedAt ? machine.archivedAt.toISOString() : null,
    createdAt: machine.createdAt.toISOString(),
    updatedAt: machine.updatedAt.toISOString(),
    openFaultCount,
    hasRecurringFault: recurringPatterns.length > 0,
    recurringFaultHighestCount: topRecurring?.count ?? 0,
    recurringFaultTopCategory: topRecurring?.category ?? null,
    totalFaultCount: machine._count.faults,
    maintenanceLogCount: machine._count.maintenanceLogs,
    activePlanCount: machine._count.maintenancePlans,
  };
}

/**
 * `/m/[token]` QR okutma sayfası için makine özetini döner.
 * `tenantDb` zorunlu olarak kullanıcının işletmesine göre filtreler; başka işletmeye
 * ait bir token okutulduğunda `null` döner (bilgi sızıntısı olmaz).
 */
export async function getMachineByQrToken(
  tenantDb: TenantDb,
  rawToken: string
): Promise<SerializedMachineQrScanSummary | null> {
  const parsedToken = qrTokenSchema.safeParse(rawToken);
  if (!parsedToken.success) {
    return null;
  }

  const machine = await tenantDb.machine.findUnique({
    where: { qrToken: parsedToken.data },
    select: {
      id: true,
      code: true,
      name: true,
      brand: true,
      model: true,
      serialNumber: true,
      location: true,
      status: true,
      criticality: true,
      archivedAt: true,
      _count: {
        select: {
          maintenanceLogs: true,
          faults: {
            where: {
              status: { in: OPEN_FAULT_STATUSES },
            },
          },
        },
      },
    },
  });

  if (!machine) {
    return null;
  }

  const recurringPatterns = await getMachineRecurringFaultPatterns(tenantDb, machine.id);
  const topRecurring = recurringPatterns[0] ?? null;

  return {
    id: machine.id,
    code: machine.code,
    name: machine.name,
    brand: machine.brand,
    model: machine.model,
    serialNumber: machine.serialNumber,
    location: machine.location,
    status: machine.status,
    criticality: machine.criticality,
    archivedAt: machine.archivedAt ? machine.archivedAt.toISOString() : null,
    openFaultCount: machine._count.faults,
    maintenanceLogCount: machine._count.maintenanceLogs,
    hasRecurringFault: recurringPatterns.length > 0,
    recurringFaultHighestCount: topRecurring?.count ?? 0,
    recurringFaultTopCategory: topRecurring?.category ?? null,
  };
}

const MAX_QR_LABELS_PER_REQUEST = 200;

/**
 * Yazdırılabilir A4 QR etiket sayfası için işletmenin makinelerini getirir.
 */
export async function getMachinesForQrLabels(
  tenantDb: TenantDb,
  singleMachineId?: string
): Promise<SerializedMachineQrLabelItem[]> {
  if (singleMachineId) {
    const parsedId = machineIdSchema.safeParse(singleMachineId);
    if (!parsedId.success) {
      return [];
    }

    const single = await tenantDb.machine.findUnique({
      where: { id: parsedId.data },
      select: {
        id: true,
        code: true,
        name: true,
        brand: true,
        model: true,
        location: true,
        qrToken: true,
        status: true,
        criticality: true,
        archivedAt: true,
      },
    });

    if (!single) {
      return [];
    }

    return [
      {
        id: single.id,
        code: single.code,
        name: single.name,
        brand: single.brand,
        model: single.model,
        location: single.location,
        qrToken: single.qrToken,
        status: single.status,
        criticality: single.criticality,
        archivedAt: single.archivedAt ? single.archivedAt.toISOString() : null,
      },
    ];
  }

  const rows = await tenantDb.machine.findMany({
    where: { archivedAt: null },
    orderBy: [{ code: "asc" }, { name: "asc" }],
    take: MAX_QR_LABELS_PER_REQUEST,
    select: {
      id: true,
      code: true,
      name: true,
      brand: true,
      model: true,
      location: true,
      qrToken: true,
      status: true,
      criticality: true,
      archivedAt: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    brand: row.brand,
    model: row.model,
    location: row.location,
    qrToken: row.qrToken,
    status: row.status,
    criticality: row.criticality,
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
  }));
}

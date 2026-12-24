import {
  AiConfidenceLevel,
  FaultCategory,
  FaultPriority,
  FaultStatus,
  MachineCriticality,
  MachineStatus,
  MediaType,
} from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { faultIdSchema, type FaultListQuery } from "@/lib/validation/faults";
import { machineIdSchema } from "@/lib/validation/machines";
import {
  serializeAiAnalysis,
  type SerializedAiAnalysis,
} from "@/server/ai-analysis";
import type { TenantDb } from "@/server/tenant-db";

export const FAULT_PAGE_SIZE = 12;

export const OPEN_FAULT_STATUSES: FaultStatus[] = [
  FaultStatus.OPEN,
  FaultStatus.IN_PROGRESS,
  FaultStatus.WAITING_PART,
];

export type FaultMachineOption = {
  id: string;
  code: string;
  name: string;
  location: string | null;
  status: MachineStatus;
  criticality: MachineCriticality;
  qrToken: string;
  archivedAt: string | null;
};

export type SerializedFaultMediaItem = {
  id: string;
  type: MediaType;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  url: string;
  createdAt: string;
};

export type SerializedFaultListItem = {
  id: string;
  title: string;
  description: string;
  category: FaultCategory;
  priority: FaultPriority;
  status: FaultStatus;
  machineStopped: boolean;
  startedAt: string;
  createdAt: string;
  machine: {
    id: string;
    code: string;
    name: string;
    location: string | null;
    status: MachineStatus;
  };
  reportedBy: {
    id: string;
    fullName: string;
  };
  photoCount: number;
  aiConfidenceLevel: AiConfidenceLevel | null;
};

export type SerializedFaultDetail = SerializedFaultListItem & {
  resolvedAt: string | null;
  closedAt: string | null;
  downtimeMinutes: number | null;
  elapsedMinutes: number;
  updatedAt: string;
  machine: {
    id: string;
    code: string;
    name: string;
    brand: string | null;
    model: string | null;
    location: string | null;
    status: MachineStatus;
    criticality: MachineCriticality;
    qrToken: string;
  };
  assignedTo: {
    id: string;
    fullName: string;
  } | null;
  media: SerializedFaultMediaItem[];
  aiAnalysis: SerializedAiAnalysis | null;
};

export type FaultListSummary = {
  openCount: number;
  inProgressCount: number;
  stoppedOpenCount: number;
  criticalOpenCount: number;
};

export type FaultListPageResult = {
  faults: SerializedFaultListItem[];
  totalFilteredCount: number;
  totalPages: number;
  currentPage: number;
  summary: FaultListSummary;
};

export type SerializedRecentMachineFault = {
  id: string;
  title: string;
  priority: FaultPriority;
  status: FaultStatus;
  machineStopped: boolean;
  startedAt: string;
  photoCount: number;
};

export function buildFaultMediaUrl(mediaId: string): string {
  return `/api/fault-media/${encodeURIComponent(mediaId)}`;
}

export async function getActiveMachinesForFaultSelect(
  tenantDb: TenantDb
): Promise<FaultMachineOption[]> {
  const rows = await tenantDb.machine.findMany({
    where: { archivedAt: null },
    orderBy: [{ code: "asc" }, { name: "asc" }],
    take: 250,
    select: {
      id: true,
      code: true,
      name: true,
      location: true,
      status: true,
      criticality: true,
      qrToken: true,
      archivedAt: true,
    },
  });

  return rows.map((row) => ({
    ...row,
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
  }));
}

export async function getMachineForFaultReport(
  tenantDb: TenantDb,
  rawMachineId: string
): Promise<FaultMachineOption | null> {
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
      location: true,
      status: true,
      criticality: true,
      qrToken: true,
      archivedAt: true,
    },
  });

  if (!machine) {
    return null;
  }

  return {
    ...machine,
    archivedAt: machine.archivedAt ? machine.archivedAt.toISOString() : null,
  };
}

export async function getFaultListPageData(
  tenantDb: TenantDb,
  query: FaultListQuery
): Promise<FaultListPageResult> {
  const where: Prisma.FaultWhereInput = {};

  if (query.durum) {
    where.status = query.durum;
  }

  if (query.aciliyet) {
    where.priority = query.aciliyet;
  }

  if (query.makine) {
    where.machineId = query.makine;
  }

  if (query.q) {
    where.OR = [
      { title: { contains: query.q, mode: "insensitive" } },
      { description: { contains: query.q, mode: "insensitive" } },
      { machine: { name: { contains: query.q, mode: "insensitive" } } },
      { machine: { code: { contains: query.q, mode: "insensitive" } } },
    ];
  }

  const [
    totalFilteredCount,
    openCount,
    inProgressCount,
    stoppedOpenCount,
    criticalOpenCount,
  ] = await Promise.all([
    tenantDb.fault.count({ where }),
    tenantDb.fault.count({ where: { status: FaultStatus.OPEN } }),
    tenantDb.fault.count({
      where: { status: { in: [FaultStatus.IN_PROGRESS, FaultStatus.WAITING_PART] } },
    }),
    tenantDb.fault.count({
      where: {
        status: { in: OPEN_FAULT_STATUSES },
        machineStopped: true,
      },
    }),
    tenantDb.fault.count({
      where: {
        status: { in: OPEN_FAULT_STATUSES },
        priority: FaultPriority.CRITICAL,
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalFilteredCount / FAULT_PAGE_SIZE));
  const currentPage = Math.min(query.sayfa, totalPages);

  const rows = await tenantDb.fault.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    skip: (currentPage - 1) * FAULT_PAGE_SIZE,
    take: FAULT_PAGE_SIZE,
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      priority: true,
      status: true,
      machineStopped: true,
      startedAt: true,
      createdAt: true,
      machine: {
        select: {
          id: true,
          code: true,
          name: true,
          location: true,
          status: true,
        },
      },
      reportedBy: {
        select: {
          id: true,
          fullName: true,
        },
      },
      _count: {
        select: {
          media: {
            where: { type: MediaType.IMAGE },
          },
        },
      },
      aiAnalysis: {
        select: {
          confidenceLevel: true,
        },
      },
    },
  });

  const faults: SerializedFaultListItem[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    priority: row.priority,
    status: row.status,
    machineStopped: row.machineStopped,
    startedAt: row.startedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    machine: row.machine,
    reportedBy: row.reportedBy,
    photoCount: row._count.media,
    aiConfidenceLevel: row.aiAnalysis?.confidenceLevel ?? null,
  }));

  return {
    faults,
    totalFilteredCount,
    totalPages,
    currentPage,
    summary: {
      openCount,
      inProgressCount,
      stoppedOpenCount,
      criticalOpenCount,
    },
  };
}

export async function getFaultDetailById(
  tenantDb: TenantDb,
  rawFaultId: string
): Promise<SerializedFaultDetail | null> {
  const parsedId = faultIdSchema.safeParse(rawFaultId);
  if (!parsedId.success) {
    return null;
  }

  const fault = await tenantDb.fault.findUnique({
    where: { id: parsedId.data },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      priority: true,
      status: true,
      machineStopped: true,
      startedAt: true,
      resolvedAt: true,
      closedAt: true,
      downtimeMinutes: true,
      createdAt: true,
      updatedAt: true,
      machine: {
        select: {
          id: true,
          code: true,
          name: true,
          brand: true,
          model: true,
          location: true,
          status: true,
          criticality: true,
          qrToken: true,
        },
      },
      reportedBy: {
        select: {
          id: true,
          fullName: true,
        },
      },
      assignedTo: {
        select: {
          id: true,
          fullName: true,
        },
      },
      media: {
        orderBy: [{ createdAt: "asc" }],
        select: {
          id: true,
          type: true,
          mimeType: true,
          sizeBytes: true,
          width: true,
          height: true,
          createdAt: true,
        },
      },
      aiAnalysis: {
        select: {
          id: true,
          faultId: true,
          modelName: true,
          suggestedCategory: true,
          suggestedPriority: true,
          confidenceLevel: true,
          summary: true,
          probableCauses: true,
          suggestedSteps: true,
          safetyWarnings: true,
          approvedByTechnician: true,
          approvedAt: true,
          createdAt: true,
          approvedBy: {
            select: {
              fullName: true,
            },
          },
        },
      },
    },
  });

  if (!fault) {
    return null;
  }

  const media: SerializedFaultMediaItem[] = fault.media.map((item) => ({
    id: item.id,
    type: item.type,
    mimeType: item.mimeType,
    sizeBytes: item.sizeBytes,
    width: item.width,
    height: item.height,
    url: buildFaultMediaUrl(item.id),
    createdAt: item.createdAt.toISOString(),
  }));

  const endTimeMs = fault.resolvedAt
    ? fault.resolvedAt.getTime()
    : fault.closedAt
      ? fault.closedAt.getTime()
      : Date.now();
  const elapsedMinutes =
    fault.downtimeMinutes ??
    Math.max(0, Math.round((endTimeMs - fault.startedAt.getTime()) / 60_000));

  return {
    id: fault.id,
    title: fault.title,
    description: fault.description,
    category: fault.category,
    priority: fault.priority,
    status: fault.status,
    machineStopped: fault.machineStopped,
    startedAt: fault.startedAt.toISOString(),
    resolvedAt: fault.resolvedAt ? fault.resolvedAt.toISOString() : null,
    closedAt: fault.closedAt ? fault.closedAt.toISOString() : null,
    downtimeMinutes: fault.downtimeMinutes,
    elapsedMinutes,
    createdAt: fault.createdAt.toISOString(),
    updatedAt: fault.updatedAt.toISOString(),
    machine: fault.machine,
    reportedBy: fault.reportedBy,
    assignedTo: fault.assignedTo,
    photoCount: media.filter((item) => item.type === MediaType.IMAGE).length,
    aiConfidenceLevel: fault.aiAnalysis?.confidenceLevel ?? null,
    media,
    aiAnalysis: fault.aiAnalysis ? serializeAiAnalysis(fault.aiAnalysis) : null,
  };
}

export async function getRecentFaultsForMachine(
  tenantDb: TenantDb,
  machineId: string,
  limit = 5
): Promise<SerializedRecentMachineFault[]> {
  const rows = await tenantDb.fault.findMany({
    where: { machineId },
    orderBy: [{ createdAt: "desc" }],
    take: limit,
    select: {
      id: true,
      title: true,
      priority: true,
      status: true,
      machineStopped: true,
      startedAt: true,
      _count: {
        select: {
          media: {
            where: { type: MediaType.IMAGE },
          },
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    priority: row.priority,
    status: row.status,
    machineStopped: row.machineStopped,
    startedAt: row.startedAt.toISOString(),
    photoCount: row._count.media,
  }));
}

"use server";

import { revalidatePath } from "next/cache";
import { MachineCriticality, MachineStatus, UserRole } from "@/generated/prisma/enums";
import {
  machineFormSchema,
  machineIdSchema,
  type MachineFormRawValues,
} from "@/lib/validation/machines";
import { AuthorizationError } from "@/server/authorization";
import { invalidateAdminDashboardCache } from "@/server/dashboard-cache";
import { generateMachineQrToken } from "@/server/qr-tokens";
import { checkRateLimit } from "@/server/rate-limit";
import { assertRoleWithTenantDb } from "@/server/tenant-db";

export type MachineFormActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<keyof MachineFormRawValues, string[]>>;
  values?: MachineFormRawValues;
  machineId?: string;
};

export type MachineMutationResult = {
  status: "success" | "error";
  message: string;
};

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function extractRawMachineValues(formData: FormData): MachineFormRawValues {
  return {
    name: getStringField(formData, "name"),
    code: getStringField(formData, "code"),
    serialNumber: getStringField(formData, "serialNumber"),
    brand: getStringField(formData, "brand"),
    model: getStringField(formData, "model"),
    location: getStringField(formData, "location"),
    installedAt: getStringField(formData, "installedAt"),
    criticality: (getStringField(formData, "criticality") ||
      MachineCriticality.MEDIUM) as MachineCriticality,
    status: (getStringField(formData, "status") || MachineStatus.ACTIVE) as MachineStatus,
    hourlyDowntimeCost: getStringField(formData, "hourlyDowntimeCost"),
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function revalidateMachinePaths(organizationId: string, machineId?: string): void {
  revalidatePath("/panel/makineler");
  revalidatePath("/panel/makineler/qr-etiketler");
  revalidatePath("/panel");
  if (machineId) {
    revalidatePath(`/panel/makineler/${machineId}`);
    revalidatePath(`/panel/makineler/${machineId}/duzenle`);
  }
  invalidateAdminDashboardCache(organizationId, "action");
}

export async function createMachineAction(
  _prevState: MachineFormActionState,
  formData: FormData
): Promise<MachineFormActionState> {
  const rawValues = extractRawMachineValues(formData);

  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(UserRole.ADMIN));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return {
        status: "error",
        message: error.message,
        values: rawValues,
      };
    }
    return {
      status: "error",
      message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın.",
      values: rawValues,
    };
  }

  const rateCheck = checkRateLimit(`machine-write:${session.user.organizationId}:${session.user.id}`, {
    max: 60,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla makine işlemi yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.",
      values: rawValues,
    };
  }

  const parsed = machineFormSchema.safeParse(rawValues);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formdaki işaretli alanları düzeltin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: rawValues,
    };
  }

  const data = parsed.data;

  try {
    const existingWithCode = await tenantDb.machine.findFirst({
      where: { code: data.code },
      select: { id: true, archivedAt: true },
    });

    if (existingWithCode) {
      const codeError = existingWithCode.archivedAt
        ? `Bu makine kodu (${data.code}) arşivlenmiş bir makinede kullanılıyor. Farklı bir kod girin veya arşivdeki makineyi geri alın.`
        : `Bu makine kodu (${data.code}) işletmenizde zaten kayıtlı. Lütfen benzersiz bir kod girin.`;

      return {
        status: "error",
        message: "Makine kodu işletmenizde benzersiz olmalıdır.",
        fieldErrors: { code: [codeError] },
        values: rawValues,
      };
    }

    const created = await tenantDb.machine.create({
      data: {
        organizationId: session.user.organizationId,
        code: data.code,
        name: data.name,
        serialNumber: data.serialNumber,
        brand: data.brand,
        model: data.model,
        location: data.location,
        qrToken: generateMachineQrToken(),
        installedAt: data.installedAt,
        criticality: data.criticality,
        status: data.status,
        hourlyDowntimeCost: data.hourlyDowntimeCost,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
    });

    revalidateMachinePaths(session.user.organizationId, created.id);

    return {
      status: "success",
      message: `${created.name} (${created.code}) makine envanterine eklendi.`,
      machineId: created.id,
    };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return {
        status: "error",
        message: "Bu makine kodu işletmenizde zaten kullanılıyor.",
        fieldErrors: {
          code: ["Bu makine kodu işletmenizde zaten kayıtlı. Lütfen farklı bir kod girin."],
        },
        values: rawValues,
      };
    }

    console.error(
      "Makine ekleme sırasında beklenmeyen hata:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return {
      status: "error",
      message: "Makine kaydedilirken bir hata oluştu. Girdiğiniz bilgiler korundu, lütfen tekrar deneyin.",
      values: rawValues,
    };
  }
}

export async function updateMachineAction(
  rawMachineId: string,
  _prevState: MachineFormActionState,
  formData: FormData
): Promise<MachineFormActionState> {
  const rawValues = extractRawMachineValues(formData);

  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(UserRole.ADMIN));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return {
        status: "error",
        message: error.message,
        values: rawValues,
      };
    }
    return {
      status: "error",
      message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın.",
      values: rawValues,
    };
  }

  const parsedId = machineIdSchema.safeParse(rawMachineId);
  if (!parsedId.success) {
    return {
      status: "error",
      message: "Geçersiz makine kimliği.",
      values: rawValues,
    };
  }

  const rateCheck = checkRateLimit(`machine-write:${session.user.organizationId}:${session.user.id}`, {
    max: 60,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla makine işlemi yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.",
      values: rawValues,
    };
  }

  const parsed = machineFormSchema.safeParse(rawValues);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formdaki işaretli alanları düzeltin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: rawValues,
    };
  }

  const machineId = parsedId.data;
  const data = parsed.data;

  try {
    const existingMachine = await tenantDb.machine.findUnique({
      where: { id: machineId },
      select: { id: true },
    });

    if (!existingMachine) {
      return {
        status: "error",
        message: "Düzenlenmek istenen makine işletmenizde bulunamadı.",
        values: rawValues,
      };
    }

    const conflictingCode = await tenantDb.machine.findFirst({
      where: {
        code: data.code,
        id: { not: machineId },
      },
      select: { id: true, archivedAt: true },
    });

    if (conflictingCode) {
      const codeError = conflictingCode.archivedAt
        ? `Bu makine kodu (${data.code}) arşivlenmiş başka bir makinede kullanılıyor.`
        : `Bu makine kodu (${data.code}) işletmenizdeki başka bir makinede kayıtlı.`;

      return {
        status: "error",
        message: "Makine kodu işletmenizde benzersiz olmalıdır.",
        fieldErrors: { code: [codeError] },
        values: rawValues,
      };
    }

    const updated = await tenantDb.machine.update({
      where: { id: machineId },
      data: {
        code: data.code,
        name: data.name,
        serialNumber: data.serialNumber,
        brand: data.brand,
        model: data.model,
        location: data.location,
        qrToken: generateMachineQrToken(),
        installedAt: data.installedAt,
        criticality: data.criticality,
        status: data.status,
        hourlyDowntimeCost: data.hourlyDowntimeCost,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
    });

    revalidateMachinePaths(session.user.organizationId, updated.id);

    return {
      status: "success",
      message: `${updated.name} (${updated.code}) bilgileri güncellendi.`,
      machineId: updated.id,
    };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return {
        status: "error",
        message: "Bu makine kodu işletmenizde zaten kullanılıyor.",
        fieldErrors: {
          code: ["Bu makine kodu işletmenizde zaten kayıtlı. Lütfen farklı bir kod girin."],
        },
        values: rawValues,
      };
    }

    console.error(
      "Makine güncelleme sırasında beklenmeyen hata:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return {
      status: "error",
      message: "Makine güncellenirken bir hata oluştu. Değişiklikleriniz korundu, lütfen tekrar deneyin.",
      values: rawValues,
    };
  }
}

export async function archiveMachineAction(rawMachineId: string): Promise<MachineMutationResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(UserRole.ADMIN));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Yetki doğrulanamadı." };
  }

  const parsedId = machineIdSchema.safeParse(rawMachineId);
  if (!parsedId.success) {
    return { status: "error", message: "Geçersiz makine kimliği." };
  }

  const rateCheck = checkRateLimit(`machine-write:${session.user.organizationId}:${session.user.id}`, {
    max: 60,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla işlem yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.",
    };
  }

  try {
    const target = await tenantDb.machine.findUnique({
      where: { id: parsedId.data },
      select: {
        id: true,
        name: true,
        code: true,
        archivedAt: true,
      },
    });

    if (!target) {
      return { status: "error", message: "Makine işletmenizde bulunamadı." };
    }

    if (target.archivedAt) {
      return {
        status: "success",
        message: `${target.name} (${target.code}) zaten arşivlenmiş durumda.`,
      };
    }

    await tenantDb.machine.update({
      where: { id: target.id },
      data: { archivedAt: new Date() },
    });

    revalidateMachinePaths(session.user.organizationId, target.id);

    return {
      status: "success",
      message: `${target.name} (${target.code}) arşivlendi. İsterseniz arşivden geri alabilirsiniz.`,
    };
  } catch (error) {
    console.error(
      "Makine arşivleme sırasında beklenmeyen hata:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return {
      status: "error",
      message: "Makine arşivlenirken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }
}

export async function restoreMachineAction(rawMachineId: string): Promise<MachineMutationResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(UserRole.ADMIN));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Yetki doğrulanamadı." };
  }

  const parsedId = machineIdSchema.safeParse(rawMachineId);
  if (!parsedId.success) {
    return { status: "error", message: "Geçersiz makine kimliği." };
  }

  const rateCheck = checkRateLimit(`machine-write:${session.user.organizationId}:${session.user.id}`, {
    max: 60,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla işlem yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.",
    };
  }

  try {
    const target = await tenantDb.machine.findUnique({
      where: { id: parsedId.data },
      select: {
        id: true,
        name: true,
        code: true,
        archivedAt: true,
      },
    });

    if (!target) {
      return { status: "error", message: "Makine işletmenizde bulunamadı." };
    }

    if (!target.archivedAt) {
      return {
        status: "success",
        message: `${target.name} (${target.code}) zaten aktif envanterde.`,
      };
    }

    await tenantDb.machine.update({
      where: { id: target.id },
      data: { archivedAt: null },
    });

    revalidateMachinePaths(session.user.organizationId, target.id);

    return {
      status: "success",
      message: `${target.name} (${target.code}) arşivden geri alındı.`,
    };
  } catch (error) {
    console.error(
      "Makine arşivden geri alma sırasında beklenmeyen hata:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return {
      status: "error",
      message: "Makine arşivden geri alınırken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }
}

export async function regenerateMachineQrTokenAction(
  rawMachineId: string
): Promise<MachineMutationResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(UserRole.ADMIN));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Yetki doğrulanamadı." };
  }

  const parsedId = machineIdSchema.safeParse(rawMachineId);
  if (!parsedId.success) {
    return { status: "error", message: "Geçersiz makine kimliği." };
  }

  const rateCheck = checkRateLimit(`machine-qr-rotate:${session.user.organizationId}:${session.user.id}`, {
    max: 30,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla QR yenileme işlemi yapıldı. Lütfen birkaç dakika bekleyin.",
    };
  }

  try {
    const target = await tenantDb.machine.findUnique({
      where: { id: parsedId.data },
      select: {
        id: true,
        name: true,
        code: true,
      },
    });

    if (!target) {
      return { status: "error", message: "Makine işletmenizde bulunamadı." };
    }

    const nextQrToken = generateMachineQrToken();

    await tenantDb.machine.update({
      where: { id: target.id },
      data: { qrToken: nextQrToken },
    });

    revalidateMachinePaths(session.user.organizationId, target.id);

    return {
      status: "success",
      message: `${target.name} (${target.code}) için yeni QR kodu üretildi. Eski etiket artık geçersizdir; yeni etiketi yazdırıp yapıştırın.`,
    };
  } catch (error) {
    console.error(
      "QR token yenileme sırasında beklenmeyen hata:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return {
      status: "error",
      message: "QR kodu yenilenirken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }
}

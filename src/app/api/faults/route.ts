import { revalidatePath } from "next/cache";
import { after, NextResponse, type NextRequest } from "next/server";
import { FaultStatus, MachineStatus, MediaType } from "@/generated/prisma/enums";
import {
  faultReportFormSchema,
  MAX_FAULT_PHOTOS,
} from "@/lib/validation/faults";
import {
  isClaudeApiConfigured,
  markAiAnalysisPending,
  runFaultAiAnalysis,
} from "@/server/ai-analysis";
import { isSameOriginMutationRequest } from "@/server/app-url";
import { invalidateAdminDashboardCache } from "@/server/dashboard-cache";
import { notifyFaultCreated } from "@/server/fault-notifications";
import { buildFaultMediaUrl } from "@/server/faults";
import {
  ImageUploadValidationError,
  validateAndProcessFaultImage,
  type ProcessedFaultImage,
} from "@/server/image-processing";
import { logger } from "@/server/logger";
import { checkPersistentRateLimit } from "@/server/rate-limit";
import { getServerSession } from "@/server/session";
import {
  deletePrivateUpload,
  generateFaultImageStorageKey,
  getActiveStorageDriver,
  savePrivateUpload,
} from "@/server/storage";
import { createTenantDb } from "@/server/tenant-db";

export const maxDuration = 60;

const MAX_MULTIPART_BODY_BYTES =
  process.env.VERCEL === "1" ? 4_500_000 : 27 * 1024 * 1024;
const MAX_ORG_DB_MEDIA_BYTES = 100 * 1024 * 1024; // 100 MB/işletme veritabanı medya kotası

function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function extractPhotoFiles(formData: FormData): File[] {
  const entries = formData.getAll("photos");
  const files: File[] = [];
  for (const entry of entries) {
    if (entry instanceof File && (entry.size > 0 || entry.name.length > 0)) {
      files.push(entry);
    }
  }
  return files;
}

/**
 * Yeni arıza bildirimi ve fotoğraf yükleme uç noktası.
 * - Oturum zorunludur; tüm aktif roller (Operatör, Teknisyen, Yönetici) arıza bildirebilir.
 * - Makine kiracı izolasyonuyla doğrulanır; başka işletmenin makinesine bildirim açılamaz.
 * - Fotoğraflar sunucuda boyut, MIME, yürütülebilir dosya ve magic-byte kontrolünden geçer,
 *   `sharp` ile en fazla 1600px WebP'ye küçültülür, EXIF/GPS bilgisi silinir ve rastgele adla
 *   `public/` dışındaki özel dizine kaydedilir.
 */
export async function POST(request: NextRequest) {
  if (!isSameOriginMutationRequest(request)) {
    return NextResponse.json(
      { error: "Geçersiz istek kaynağı." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BODY_BYTES) {
      return NextResponse.json(
        {
          error:
            "Gönderilen fotoğraf boyutu izin verilen toplam sınırı aşıyor. Lütfen daha küçük veya daha az fotoğraf seçin.",
        },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Arıza bildirmek için oturum açmanız gerekiyor." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const organizationId = session.user.organizationId;

  const rateCheck = await checkPersistentRateLimit(
    `fault-create:${organizationId}:${session.user.id}`,
    {
      max: 30,
      windowMs: 15 * 60 * 1000,
    }
  );

  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error:
          "Kısa sürede çok fazla arıza bildirimi gönderildi. Lütfen birkaç dakika bekleyip tekrar deneyin.",
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rateCheck.retryAfterSeconds),
        },
      }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      {
        error:
          "Form verisi okunamadı. Fotoğrafların boyutunu kontrol edip tekrar göndermeyi deneyin.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rawInput = {
    machineId: getFormString(formData, "machineId"),
    title: getFormString(formData, "title"),
    description: getFormString(formData, "description"),
    priority: getFormString(formData, "priority"),
    machineStopped: getFormString(formData, "machineStopped"),
    startedAt: getFormString(formData, "startedAt"),
  };

  const parsed = faultReportFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Lütfen formdaki işaretli alanları kontrol edin.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const photoFiles = extractPhotoFiles(formData);
  if (photoFiles.length > MAX_FAULT_PHOTOS) {
    return NextResponse.json(
      {
        error: `Tek bildirimde en fazla ${MAX_FAULT_PHOTOS} fotoğraf yüklenebilir.`,
        fieldErrors: {
          photos: [`En fazla ${MAX_FAULT_PHOTOS} fotoğraf ekleyebilirsiniz.`],
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const data = parsed.data;
  const tenantDb = createTenantDb(organizationId);

  const machine = await tenantDb.machine.findUnique({
    where: { id: data.machineId },
    select: {
      id: true,
      code: true,
      name: true,
      location: true,
      status: true,
      archivedAt: true,
      qrToken: true,
    },
  });

  if (!machine) {
    return NextResponse.json(
      {
        error: "Seçilen makine işletmenizde bulunamadı.",
        fieldErrors: {
          machineId: ["Geçerli bir makine seçin."],
        },
      },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (machine.archivedAt) {
    return NextResponse.json(
      {
        error: "Arşivlenmiş makineler için yeni arıza bildirimi oluşturulamaz.",
        fieldErrors: {
          machineId: ["Bu makine arşivlenmiş durumda. Aktif bir makine seçin."],
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  // Tüm fotoğrafları önce sunucuda doğrula ve sharp ile WebP'ye dönüştür
  const processedImages: Array<{ storageKey: string; image: ProcessedFaultImage }> = [];
  for (let index = 0; index < photoFiles.length; index += 1) {
    const file = photoFiles[index];
    try {
      const image = await validateAndProcessFaultImage(file);
      const storageKey = generateFaultImageStorageKey(organizationId);
      processedImages.push({ storageKey, image });
    } catch (error) {
      const message =
        error instanceof ImageUploadValidationError
          ? error.message
          : "Fotoğraflardan biri doğrulanamadı. Lütfen geçerli bir görsel seçin.";
      return NextResponse.json(
        {
          error: message,
          fieldErrors: {
            photos: [`${index + 1}. fotoğraf: ${message}`],
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  // İşlenen WebP dosyalarını etkin depolama sürücüsüne kaydet:
  // - "local" (VPS/yerel): `public/` dışındaki özel dizine yazar (veritabanı hatasında geri silinir)
  // - "database" (Vercel/sunucusuz): doğrudan PostgreSQL `fault_media.binary_data` sütununda saklar
  const storageDriver = getActiveStorageDriver();
  if (storageDriver === "database" && processedImages.length > 0) {
    const incomingBytes = processedImages.reduce(
      (sum, item) => sum + item.image.sizeBytes,
      0
    );
    const existingUsage = await tenantDb.faultMedia.aggregate({
      where: { binaryData: { not: null } },
      _sum: { sizeBytes: true },
    });
    if ((existingUsage._sum.sizeBytes ?? 0) + incomingBytes > MAX_ORG_DB_MEDIA_BYTES) {
      return NextResponse.json(
        {
          error:
            "İşletmenizin fotoğraf depolama kotası doldu. Lütfen yöneticinizle iletişime geçin.",
        },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }
  }
  const writtenStorageKeys: string[] = [];
  try {
    if (storageDriver === "local") {
      for (const item of processedImages) {
        await savePrivateUpload(item.storageKey, organizationId, item.image.buffer);
        writtenStorageKeys.push(item.storageKey);
      }
    }

    const createdFault = await tenantDb.fault.create({
      data: {
        organizationId,
        machineId: machine.id,
        reportedById: session.user.id,
        title: data.title,
        description: data.description,
        priority: data.priority,
        status: FaultStatus.OPEN,
        machineStopped: data.machineStopped,
        startedAt: data.startedAt,
        statusHistory: {
          create: {
            organizationId,
            changedById: session.user.id,
            fromStatus: null,
            toStatus: FaultStatus.OPEN,
            note: "Arıza bildirimi oluşturuldu.",
          },
        },
        media:
          processedImages.length > 0
            ? {
                create: processedImages.map((item) => ({
                  organizationId,
                  type: MediaType.IMAGE,
                  storageKey: item.storageKey,
                  mimeType: item.image.mimeType,
                  sizeBytes: item.image.sizeBytes,
                  width: item.image.width,
                  height: item.image.height,
                  binaryData:
                    storageDriver === "database"
                      ? Uint8Array.from(item.image.buffer)
                      : undefined,
                })),
              }
            : undefined,
      },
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
        media: {
          orderBy: [{ createdAt: "asc" }],
          select: {
            id: true,
            mimeType: true,
            sizeBytes: true,
            width: true,
            height: true,
          },
        },
      },
    });

    // Yeni arızalar başlangıçta OTHER kategorisinde açıldığı için yanlış pozitif
    // üretmemek adına tekrar eden arıza senkronizasyonu sınıflandırılmış kategoride çalıştırılır.
    const isRecurring = false;

    let updatedMachineStatus = machine.status;
    if (data.machineStopped && machine.status !== MachineStatus.FAULTY) {
      await tenantDb.machine.update({
        where: { id: machine.id },
        data: { status: MachineStatus.FAULTY },
      });
      updatedMachineStatus = MachineStatus.FAULTY;
    }

    await notifyFaultCreated(tenantDb, {
      organizationId,
      faultId: createdFault.id,
      machineId: machine.id,
      machineCode: machine.code,
      machineName: machine.name,
      faultTitle: createdFault.title,
      priority: createdFault.priority,
      machineStopped: createdFault.machineStopped,
      reportedById: session.user.id,
      reportedByName: session.user.fullName,
    });

    revalidatePath("/panel", "layout");
    revalidatePath("/panel");
    revalidatePath("/panel/arizalar");
    revalidatePath("/panel/islerim");
    revalidatePath("/panel/bildirimler");
    revalidatePath("/panel/makineler");
    revalidatePath(`/panel/makineler/${machine.id}`);
    revalidatePath(`/m/${machine.qrToken}`);
    invalidateAdminDashboardCache(organizationId, "route");

    // Yapay zekâ servisi etkinse analizi arka planda atomik DB kilidiyle başlat
    if (isClaudeApiConfigured()) {
      const acquired = await markAiAnalysisPending(organizationId, createdFault.id);
      if (acquired) {
        after(async () => {
          await runFaultAiAnalysis({
            organizationId,
            faultId: createdFault.id,
            requestedByUserId: session.user.id,
            lockAlreadyAcquired: true,
          });
        });
      }
    }

    return NextResponse.json(
      {
        fault: {
          id: createdFault.id,
          title: createdFault.title,
          description: createdFault.description,
          priority: createdFault.priority,
          status: createdFault.status,
          machineStopped: createdFault.machineStopped,
          isRecurring,
          startedAt: createdFault.startedAt.toISOString(),
          createdAt: createdFault.createdAt.toISOString(),
          machine: {
            id: machine.id,
            code: machine.code,
            name: machine.name,
            location: machine.location,
            status: updatedMachineStatus,
          },
          media: createdFault.media.map((item) => ({
            id: item.id,
            mimeType: item.mimeType,
            sizeBytes: item.sizeBytes,
            width: item.width,
            height: item.height,
            url: buildFaultMediaUrl(item.id),
          })),
        },
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    // Herhangi bir yazma/veritabanı hatasında yetim dosyaları temizle
    await Promise.all(
      writtenStorageKeys.map((key) => deletePrivateUpload(key, organizationId))
    );

    logger.error("faults.create_failed", { error });

    return NextResponse.json(
      {
        error:
          "Arıza bildirimi kaydedilirken bir sunucu hatası oluştu. Form bilgileriniz korundu, lütfen tekrar deneyin.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

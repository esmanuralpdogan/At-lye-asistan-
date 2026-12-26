import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ImageUploadValidationError,
  validateAndProcessFaultImage,
} from "@/server/image-processing";
import {
  generateFaultImageStorageKey,
  resolveSafeStoragePath,
  StorageSecurityError,
} from "@/server/storage";

const capturedQueries: Array<{
  model: string;
  operation: string;
  args: Record<string, unknown>;
}> = [];
let nextMockResult: unknown = null;

type ExtensionHandler = (ctx: {
  model?: string;
  operation: string;
  args: Record<string, unknown>;
  query: (nextArgs: Record<string, unknown>) => Promise<unknown>;
}) => Promise<unknown>;

vi.mock("@/server/db", () => ({
  db: {
    $extends: (ext: {
      query: {
        $allModels: {
          $allOperations: ExtensionHandler;
        };
      };
    }) => {
      const handler = ext.query.$allModels.$allOperations;
      const makeModelProxy = (model: string) =>
        new Proxy(
          {},
          {
            get(_target, prop: string) {
              return (args: Record<string, unknown> = {}) =>
                handler({
                  model,
                  operation: prop,
                  args,
                  query: async (nextArgs) => {
                    capturedQueries.push({ model, operation: prop, args: nextArgs });
                    return nextMockResult;
                  },
                });
            },
          }
        );

      return {
        machine: makeModelProxy("Machine"),
        fault: makeModelProxy("Fault"),
        organization: makeModelProxy("Organization"),
        session: makeModelProxy("Session"),
        account: makeModelProxy("Account"),
        verification: makeModelProxy("Verification"),
      };
    },
  },
}));

import { createTenantDb, TenantIsolationError } from "@/server/tenant-db";

describe("Çok kiracılı veri izolasyonu ve IDOR koruması (createTenantDb)", () => {
  beforeEach(() => {
    capturedQueries.length = 0;
    nextMockResult = null;
  });

  it("boş organizationId ile istemci oluşturulmasını reddeder", () => {
    expect(() => createTenantDb("")).toThrow(TenantIsolationError);
    expect(() => createTenantDb("   ")).toThrow(TenantIsolationError);
  });

  it("findMany sorgularına OR koşulu olsa bile zorunlu AND organizationId filtresi ekler", async () => {
    const tenantDb = createTenantDb("org_alpha_001") as unknown as {
      machine: { findMany: (args?: Record<string, unknown>) => Promise<unknown> };
    };

    nextMockResult = [];
    await tenantDb.machine.findMany({
      where: {
        OR: [{ code: "CNC-01" }, { organizationId: "org_beta_002" }],
      },
    });

    expect(capturedQueries).toHaveLength(1);
    expect(capturedQueries[0]?.args.where).toEqual({
      AND: [
        { OR: [{ code: "CNC-01" }, { organizationId: "org_beta_002" }] },
        { organizationId: "org_alpha_001" },
      ],
    });
  });

  it("findUnique / update / delete işlemlerinde farklı kiracı organizationId enjeksiyonunu reddeder", async () => {
    const tenantDb = createTenantDb("org_alpha_001") as unknown as {
      fault: {
        findUnique: (args: Record<string, unknown>) => Promise<unknown>;
        update: (args: Record<string, unknown>) => Promise<unknown>;
        create: (args: Record<string, unknown>) => Promise<unknown>;
      };
    };

    await expect(
      tenantDb.fault.findUnique({
        where: { id: "fault_1", organizationId: "org_beta_002" },
      })
    ).rejects.toThrow(TenantIsolationError);

    await expect(
      tenantDb.fault.update({
        where: { id: "fault_1" },
        data: { organizationId: "org_beta_002" },
      })
    ).rejects.toThrow(TenantIsolationError);

    await expect(
      tenantDb.fault.create({
        data: { title: "IDOR", organizationId: "org_beta_002" },
      })
    ).rejects.toThrow(TenantIsolationError);

    await expect(
      tenantDb.fault.create({
        data: {
          title: "IDOR connect",
          organization: { connect: { id: "org_beta_002" } },
        },
      })
    ).rejects.toThrow(TenantIsolationError);
  });

  it("veritabanından yanlış kiracıya ait tekil sonuç dönerse defense-in-depth doğrulaması hata fırlatır", async () => {
    const tenantDb = createTenantDb("org_alpha_001") as unknown as {
      machine: { findUnique: (args: Record<string, unknown>) => Promise<unknown> };
    };

    nextMockResult = { id: "m_beta", organizationId: "org_beta_002" };
    await expect(
      tenantDb.machine.findUnique({ where: { id: "m_beta" } })
    ).rejects.toThrow(TenantIsolationError);
  });

  it("Account ve Verification tablolarına kiracı katmanından erişimi tamamen engeller", async () => {
    const tenantDb = createTenantDb("org_alpha_001") as unknown as {
      account: { findMany: () => Promise<unknown> };
      verification: { findFirst: () => Promise<unknown> };
    };

    await expect(tenantDb.account.findMany()).rejects.toThrow(TenantIsolationError);
    await expect(tenantDb.verification.findFirst()).rejects.toThrow(TenantIsolationError);
  });

  it("Organization oluşturma/silme ve Session yazma işlemlerini engeller, Session silmeyi kiracıya kısıtlar", async () => {
    const tenantDb = createTenantDb("org_alpha_001") as unknown as {
      organization: {
        create: (args: Record<string, unknown>) => Promise<unknown>;
        delete: (args: Record<string, unknown>) => Promise<unknown>;
      };
      session: {
        deleteMany: (args: Record<string, unknown>) => Promise<unknown>;
        update: (args: Record<string, unknown>) => Promise<unknown>;
      };
    };

    await expect(
      tenantDb.organization.create({ data: { name: "Yeni" } })
    ).rejects.toThrow(TenantIsolationError);
    await expect(
      tenantDb.organization.delete({ where: { id: "org_alpha_001" } })
    ).rejects.toThrow(TenantIsolationError);
    await expect(
      tenantDb.session.update({ where: { id: "s1" }, data: {} })
    ).rejects.toThrow(TenantIsolationError);

    nextMockResult = { count: 1 };
    await tenantDb.session.deleteMany({ where: { userId: "u1" } });
    expect(capturedQueries[0]?.args.where).toEqual({
      AND: [{ userId: "u1" }, { user: { organizationId: "org_alpha_001" } }],
    });
  });
});

describe("Güvenli dosya depolama ve görsel yükleme uç durumları", () => {
  it("dizin gezintisi (path traversal) ve başka işletmeye ait storageKey erişimini reddeder", () => {
    const validKey = generateFaultImageStorageKey("org_alpha_001");
    expect(resolveSafeStoragePath(validKey, "org_alpha_001")).toContain("org_alpha_001");

    expect(() =>
      resolveSafeStoragePath(validKey, "org_beta_002")
    ).toThrow(StorageSecurityError);

    expect(() =>
      resolveSafeStoragePath("../secret.txt", "org_alpha_001")
    ).toThrow(StorageSecurityError);

    expect(() =>
      resolveSafeStoragePath("org_alpha_001/../../.env", "org_alpha_001")
    ).toThrow(StorageSecurityError);
  });

  it("5 MB üzerindeki dosya, boş dosya, EXE, SVG ve sahte MIME görselleri reddeder", async () => {
    const emptyFile = new File([], "empty.jpg", { type: "image/jpeg" });
    await expect(validateAndProcessFaultImage(emptyFile)).rejects.toThrow(
      ImageUploadValidationError
    );

    const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024, 0xff);
    const oversizedFile = new File([oversizedBuffer], "huge.jpg", {
      type: "image/jpeg",
    });
    await expect(validateAndProcessFaultImage(oversizedFile)).rejects.toThrow(
      "en fazla 5 MB"
    );

    // Windows PE/EXE imzası (MZ)
    const exeBytes = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00]);
    const fakeExe = new File([exeBytes], "photo.jpg", { type: "image/jpeg" });
    await expect(validateAndProcessFaultImage(fakeExe)).rejects.toThrow(
      ImageUploadValidationError
    );

    // SVG XSS girişimi
    const svgFile = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
      "image.svg",
      { type: "image/svg+xml" }
    );
    await expect(validateAndProcessFaultImage(svgFile)).rejects.toThrow(
      ImageUploadValidationError
    );

    // Gerçek PNG baytlarını image/jpeg olarak gönderme (MIME spoofing)
    const realPng = await sharp({
      create: { width: 64, height: 64, channels: 3, background: { r: 20, g: 80, b: 200 } },
    })
      .png()
      .toBuffer();
    const spoofed = new File([new Uint8Array(realPng)], "spoof.jpg", {
      type: "image/jpeg",
    });
    await expect(validateAndProcessFaultImage(spoofed)).rejects.toThrow(
      "uyuşmuyor"
    );
  });

  it("geçerli büyük fotoğrafı 1600px altına WebP'ye küçültür ve EXIF meta verisini temizler", async () => {
    const jpegWithExif = await sharp({
      create: { width: 2200, height: 1100, channels: 3, background: { r: 40, g: 120, b: 200 } },
    })
      .withExif({
        IFD0: {
          Make: "TestCamera",
          Model: "SecretGPSModel",
        },
      })
      .jpeg()
      .toBuffer();

    const validFile = new File([new Uint8Array(jpegWithExif)], "ariza.jpg", {
      type: "image/jpeg",
    });
    const processed = await validateAndProcessFaultImage(validFile);

    expect(processed.mimeType).toBe("image/webp");
    expect(processed.width).toBeLessThanOrEqual(1600);
    expect(processed.height).toBeLessThanOrEqual(1600);

    const outMeta = await sharp(processed.buffer).metadata();
    expect(outMeta.format).toBe("webp");
    expect(outMeta.exif).toBeUndefined();
  });
});

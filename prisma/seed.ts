import "dotenv/config";
import { randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  AiConfidenceLevel,
  FaultCategory,
  FaultPriority,
  FaultStatus,
  MachineCriticality,
  MachineStatus,
  MaintenanceType,
  NotificationType,
  UserRole,
} from "../src/generated/prisma/enums";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL ortam değişkeni tanımlı değil.");
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    // 1. Demo işletme (1 işletme)
    const organization = await prisma.organization.upsert({
      where: { slug: "bartin-metal-atolyesi" },
      update: {
        name: "Bartın Metal İşleme Atölyesi",
        sector: "Metal İşleme",
        hourlyDowntimeCost: 1250.0,
        isActive: true,
      },
      create: {
        name: "Bartın Metal İşleme Atölyesi",
        slug: "bartin-metal-atolyesi",
        sector: "Metal İşleme",
        hourlyDowntimeCost: 1250.0,
        isActive: true,
      },
    });

    // 2. Demo kullanıcılar (3 kullanıcı: Yönetici, Teknisyen, Operatör)
    const demoPassword = process.env.DEMO_USER_PASSWORD ?? "AtolyeDemo!2026";
    const [adminHash, technicianHash, operatorHash] = await Promise.all([
      hashPassword(demoPassword),
      hashPassword(demoPassword),
      hashPassword(demoPassword),
    ]);

    const admin = await prisma.user.upsert({
      where: { email: "yonetici@bartinmetal.demo" },
      update: {
        organizationId: organization.id,
        fullName: "Ahmet Yılmaz",
        role: UserRole.ADMIN,
        phone: "05320000001",
        isActive: true,
        emailVerified: true,
      },
      create: {
        organizationId: organization.id,
        fullName: "Ahmet Yılmaz",
        email: "yonetici@bartinmetal.demo",
        role: UserRole.ADMIN,
        phone: "05320000001",
        isActive: true,
        emailVerified: true,
      },
    });

    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: "credential", accountId: admin.id } },
      update: { password: adminHash },
      create: {
        userId: admin.id,
        providerId: "credential",
        accountId: admin.id,
        password: adminHash,
      },
    });

    const technician = await prisma.user.upsert({
      where: { email: "teknisyen@bartinmetal.demo" },
      update: {
        organizationId: organization.id,
        fullName: "Mehmet Demir",
        role: UserRole.TECHNICIAN,
        phone: "05320000002",
        isActive: true,
        emailVerified: true,
      },
      create: {
        organizationId: organization.id,
        fullName: "Mehmet Demir",
        email: "teknisyen@bartinmetal.demo",
        role: UserRole.TECHNICIAN,
        phone: "05320000002",
        isActive: true,
        emailVerified: true,
      },
    });

    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: "credential", accountId: technician.id } },
      update: { password: technicianHash },
      create: {
        userId: technician.id,
        providerId: "credential",
        accountId: technician.id,
        password: technicianHash,
      },
    });

    const operator = await prisma.user.upsert({
      where: { email: "operator@bartinmetal.demo" },
      update: {
        organizationId: organization.id,
        fullName: "Ayşe Kaya",
        role: UserRole.OPERATOR,
        phone: "05320000003",
        isActive: true,
        emailVerified: true,
      },
      create: {
        organizationId: organization.id,
        fullName: "Ayşe Kaya",
        email: "operator@bartinmetal.demo",
        role: UserRole.OPERATOR,
        phone: "05320000003",
        isActive: true,
        emailVerified: true,
      },
    });

    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: "credential", accountId: operator.id } },
      update: { password: operatorHash },
      create: {
        userId: operator.id,
        providerId: "credential",
        accountId: operator.id,
        password: operatorHash,
      },
    });

    // 3. Demo makineler (5 makine - tahmin edilemez kriptografik qrToken ile)
    const generateQrToken = () => randomBytes(24).toString("base64url");
    const isStrongQrToken = (token: string) =>
      token.length >= 32 && /^[A-Za-z0-9_-]+$/.test(token) && !token.startsWith("qr-");

    const machineDefinitions = [
      {
        code: "CNC-01",
        name: "CNC Dik İşleme Merkezi 1",
        brand: "Mazak",
        model: "VCN-530C",
        serialNumber: "MZ-2022-0104",
        location: "Hat A - Bölüm 1",
        status: MachineStatus.FAULTY,
        criticality: MachineCriticality.CRITICAL,
        hourlyDowntimeCost: 1800.0,
        installedAt: new Date("2022-03-15T00:00:00Z"),
      },
      {
        code: "TRN-02",
        name: "CNC Torna Tezgâhı 2",
        brand: "Goodway",
        model: "GS-260Y",
        serialNumber: "GW-2021-0482",
        location: "Hat A - Bölüm 2",
        status: MachineStatus.ACTIVE,
        criticality: MachineCriticality.HIGH,
        hourlyDowntimeCost: 1400.0,
        installedAt: new Date("2021-06-10T00:00:00Z"),
      },
      {
        code: "PRS-03",
        name: "Hidrolik Eksantrik Pres 100T",
        brand: "Dirinler",
        model: "DRN-100H",
        serialNumber: "DR-2020-0891",
        location: "Hat B - Pres Alanı",
        status: MachineStatus.IN_MAINTENANCE,
        criticality: MachineCriticality.HIGH,
        hourlyDowntimeCost: 1100.0,
        installedAt: new Date("2020-09-20T00:00:00Z"),
      },
      {
        code: "LZR-04",
        name: "Fiber Lazer Kesim Makinesi",
        brand: "Durmazlar",
        model: "HD-F 3015",
        serialNumber: "DZ-2023-0217",
        location: "Hat B - Kesim Alanı",
        status: MachineStatus.ACTIVE,
        criticality: MachineCriticality.CRITICAL,
        hourlyDowntimeCost: 2200.0,
        installedAt: new Date("2023-02-01T00:00:00Z"),
      },
      {
        code: "KMP-05",
        name: "Vidalı Hava Kompresörü",
        brand: "Dalgakıran",
        model: "TIDY 20",
        serialNumber: "DK-2019-1156",
        location: "Yardımcı Tesis Odası",
        status: MachineStatus.ACTIVE,
        criticality: MachineCriticality.MEDIUM,
        hourlyDowntimeCost: 950.0,
        installedAt: new Date("2019-11-05T00:00:00Z"),
      },
    ];

    const machines = [];
    for (const def of machineDefinitions) {
      const existingMachine = await prisma.machine.findUnique({
        where: {
          organizationId_code: {
            organizationId: organization.id,
            code: def.code,
          },
        },
        select: { id: true, qrToken: true },
      });

      const machine = await prisma.machine.upsert({
        where: {
          organizationId_code: {
            organizationId: organization.id,
            code: def.code,
          },
        },
        update: {
          name: def.name,
          brand: def.brand,
          model: def.model,
          serialNumber: def.serialNumber,
          location: def.location,
          status: def.status,
          criticality: def.criticality,
          hourlyDowntimeCost: def.hourlyDowntimeCost,
          installedAt: def.installedAt,
          ...(existingMachine && !isStrongQrToken(existingMachine.qrToken)
            ? { qrToken: generateQrToken() }
            : {}),
        },
        create: {
          organizationId: organization.id,
          ...def,
          qrToken: generateQrToken(),
        },
      });
      machines.push(machine);
    }

    const cncMachine = machines[0];
    const compressorMachine = machines[4];

    // 4. Örnek arıza, yapay zekâ analizi, bakım planı, bakım geçmişi ve bildirim (idempotent)
    const existingFault = await prisma.fault.findFirst({
      where: {
        organizationId: organization.id,
        machineId: cncMachine.id,
        title: "İş mili aşırı ısınma ve titreşim uyarısı",
      },
    });

    if (!existingFault) {
      const fault = await prisma.fault.create({
        data: {
          organizationId: organization.id,
          machineId: cncMachine.id,
          reportedById: operator.id,
          assignedToId: technician.id,
          title: "İş mili aşırı ısınma ve titreşim uyarısı",
          description:
            "Yüksek devirde kesim sırasında iş mili sıcaklığı yükseldi ve normalin üzerinde titreşim sesi geldi.",
          category: FaultCategory.THERMAL,
          priority: FaultPriority.HIGH,
          status: FaultStatus.IN_PROGRESS,
          isRecurring: false,
          startedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
          statusHistory: {
            create: [
              {
                organizationId: organization.id,
                changedById: operator.id,
                fromStatus: null,
                toStatus: FaultStatus.OPEN,
                note: "Arıza bildirimi oluşturuldu.",
                createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
              },
              {
                organizationId: organization.id,
                changedById: technician.id,
                fromStatus: FaultStatus.OPEN,
                toStatus: FaultStatus.INVESTIGATING,
                note: "İş mili ve soğutma ünitesi incelemeye alındı.",
                createdAt: new Date(Date.now() - 100 * 60 * 1000),
              },
              {
                organizationId: organization.id,
                changedById: technician.id,
                fromStatus: FaultStatus.INVESTIGATING,
                toStatus: FaultStatus.IN_PROGRESS,
                note: "Soğutma filtresi değişimi için çözüme başlandı.",
                createdAt: new Date(Date.now() - 75 * 60 * 1000),
              },
            ],
          },
          aiAnalysis: {
            create: {
              organizationId: organization.id,
              modelName: "claude-sonnet-5-5",
              inputHash: "seed-demo-cnc01-thermal-v1",
              suggestedCategory: FaultCategory.THERMAL,
              suggestedPriority: FaultPriority.HIGH,
              confidenceLevel: AiConfidenceLevel.HIGH,
              summary:
                "İş mili rulman aşınması veya soğutma sıvısı dolaşım yetersizliği kaynaklı ısınma olasılığı yüksektir.",
              probableCauses: [
                "İş mili soğutma ünitesinde düşük sıvı seviyesi veya tıkalı filtre",
                "İş mili ön rulmanlarında aşınma veya yağlama eksikliği",
                "Takım tutucuda balans bozukluğu",
              ],
              suggestedSteps: [
                "Makineyi güvenli duruşa alın ve enerji kilitleme (LOTO) uygulayın.",
                "Soğutma ünitesi sıvı seviyesini ve filtre temizliğini kontrol edin.",
                "Takım tutucuyu çıkarıp temizleyin ve başka bir tutucu ile düşük devirde test edin.",
                "Titreşim devam ederse iş mili rulman boşluğunu komparatör ile ölçün.",
              ],
              safetyWarnings: ["İş mili tamamen durmadan ve soğumadan mekanik müdahale yapmayın."],
              approvedByTechnician: false,
            },
          },
          notifications: {
            create: [
              {
                organizationId: organization.id,
                userId: technician.id,
                machineId: cncMachine.id,
                type: NotificationType.FAULT_ASSIGNED,
                title: "Yeni arıza atandı: CNC-01",
                message:
                  "CNC Dik İşleme Merkezi 1 için yüksek öncelikli ısınma ve titreşim arızası size atandı.",
              },
              {
                organizationId: organization.id,
                userId: admin.id,
                machineId: cncMachine.id,
                type: NotificationType.FAULT_CREATED,
                title: "Yüksek öncelikli arıza bildirimi",
                message: "Ayşe Kaya, CNC-01 makinesi için yeni arıza kaydı oluşturdu.",
              },
            ],
          },
        },
      });

      await prisma.maintenanceLog.create({
        data: {
          organizationId: organization.id,
          machineId: cncMachine.id,
          faultId: fault.id,
          performedById: technician.id,
          type: MaintenanceType.INSPECTION,
          summary: "İlk kontrol yapıldı, soğutma filtresi incelemeye alındı",
          details: "Soğutma sıvısı debisi düşük ölçüldü, filtre değişimi planlandı.",
          durationMinutes: 25,
          cost: 0,
        },
      });
    }

    const existingPlan = await prisma.maintenancePlan.findFirst({
      where: {
        organizationId: organization.id,
        machineId: compressorMachine.id,
        title: "Aylık Hava Filtresi ve Yağ Seviyesi Kontrolü",
      },
    });

    if (!existingPlan) {
      const plan = await prisma.maintenancePlan.create({
        data: {
          organizationId: organization.id,
          machineId: compressorMachine.id,
          title: "Aylık Hava Filtresi ve Yağ Seviyesi Kontrolü",
          description:
            "Emme filtresini temizle/değiştir, kompresör yağ seviyesini ve kayış gerginliğini kontrol et.",
          intervalDays: 30,
          lastCompletedAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
          nextDueAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
          isActive: true,
        },
      });

      await prisma.maintenanceLog.create({
        data: {
          organizationId: organization.id,
          machineId: compressorMachine.id,
          planId: plan.id,
          performedById: technician.id,
          type: MaintenanceType.PREVENTIVE,
          summary: "Aylık hava filtresi temizliği ve kompresör yağ kontrolü tamamlandı",
          replacedParts: "Hava emme filtresi (1 adet)",
          durationMinutes: 45,
          cost: 850.0,
          performedAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
        },
      });
    }

    console.info(
      `Seed tamamlandı: 1 işletme (${organization.name}), 3 kullanıcı (${admin.email}, ${technician.email}, ${operator.email}), ${machines.length} makine.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Seed hatası:", error);
  process.exit(1);
});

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
    const latheMachine = machines[1];
    const pressMachine = machines[2];
    const laserMachine = machines[3];
    const compressorMachine = machines[4];

    // 4. Örnek arıza, yapay zekâ analizi, bakım planı, bakım geçmişi ve bildirim (idempotent)
    const dayMs = 24 * 60 * 60 * 1000;
    const hourMs = 60 * 60 * 1000;
    const nowMs = Date.now();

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
          machineStopped: true,
          isRecurring: true,
          startedAt: new Date(nowMs - 2 * hourMs),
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
    } else if (!existingFault.isRecurring) {
      await prisma.fault.update({
        where: { id: existingFault.id },
        data: { isRecurring: true },
      });
    }

    // 4b. Faz 12 test verisi: CNC-01 için son 30 günde toplam 3 THERMAL arıza (tekrar eden arıza)
    // + 1 eski MECHANICAL arıza + 1 periyodik bakım kaydı (idempotent)
    const historicalFaultSpecs = [
      {
        machineId: cncMachine.id,
        title: "Soğutma ünitesi sıcaklık alarmı (68°C)",
        description:
          "Seri talaş kaldırma esnasında soğutma sıvısı sıcaklığı alarm eşiğine çıktı, makine koruma duruşuna geçti.",
        category: FaultCategory.THERMAL,
        priority: FaultPriority.HIGH,
        status: FaultStatus.CLOSED,
        machineStopped: true,
        isRecurring: true,
        startedAt: new Date(nowMs - 21 * dayMs),
        resolvedAt: new Date(nowMs - 21 * dayMs + 95 * 60 * 1000),
        closedAt: new Date(nowMs - 21 * dayMs + 110 * 60 * 1000),
        downtimeMinutes: 95,
        estimatedCost: 2850.0,
        log: {
          type: MaintenanceType.CORRECTIVE,
          summary: "Soğutma radyatörü temizlendi ve düşük debili pompa bağlantısı sıkıldı",
          details: "Radyatör peteklerinde yoğun talaş birikimi temizlendi, devir daim testi yapıldı.",
          replacedParts: "Soğutma hattı kelepçesi (2 adet)",
          durationMinutes: 75,
          cost: 420.0,
        },
      },
      {
        machineId: cncMachine.id,
        title: "İş mili soğutma sıvısı yüksek sıcaklık uyarısı",
        description:
          "Vardiya ortasında iş mili gövdesinde belirgin sıcaklık artışı gözlendi ve sıcaklık ikazı verdi.",
        category: FaultCategory.THERMAL,
        priority: FaultPriority.MEDIUM,
        status: FaultStatus.RESOLVED,
        machineStopped: true,
        isRecurring: true,
        startedAt: new Date(nowMs - 9 * dayMs),
        resolvedAt: new Date(nowMs - 9 * dayMs + 60 * 60 * 1000),
        closedAt: null,
        downtimeMinutes: 60,
        estimatedCost: 1800.0,
        log: {
          type: MaintenanceType.CORRECTIVE,
          summary: "Soğutma sıvısı takviye edildi ve geri dönüş filtresi değiştirildi",
          details: "Filtre kartuşu tıkalıydı, yeni kartuş takılıp sıcaklık 38°C seviyesinde sabitlendi.",
          replacedParts: "Soğutma geri dönüş filtre kartuşu (1 adet)",
          durationMinutes: 45,
          cost: 680.0,
        },
      },
      {
        machineId: cncMachine.id,
        title: "Takım değiştirici magazin sıkışması",
        description:
          "Otomatik takım değişimi sırasında 12 numaralı yuva takıldı ve kol yarı konumda bekledi.",
        category: FaultCategory.MECHANICAL,
        priority: FaultPriority.MEDIUM,
        status: FaultStatus.CLOSED,
        machineStopped: true,
        isRecurring: false,
        startedAt: new Date(nowMs - 42 * dayMs),
        resolvedAt: new Date(nowMs - 42 * dayMs + 50 * 60 * 1000),
        closedAt: new Date(nowMs - 42 * dayMs + 65 * 60 * 1000),
        downtimeMinutes: 50,
        estimatedCost: 1500.0,
        log: {
          type: MaintenanceType.CORRECTIVE,
          summary: "Magazin kilitleme pimi hizalandı ve kızak yağlandı",
          details: "Gevşeyen sensör braketi sabitlenip 20 ardışık takım değişimi test edildi.",
          replacedParts: "M6 sabitleme cıvatası ve pul seti",
          durationMinutes: 40,
          cost: 150.0,
        },
      },
      // Kontrol makinesi (TRN-02): 30 günde 2 arıza -> tekrar eden uyarısı vermemeli, MTBF hesaplanmalı
      {
        machineId: latheMachine.id,
        title: "Taret konum sensörü okuma hatası",
        description:
          "Taret 4 numaralı istasyona dönerken konum doğrulama sinyali gelmedi.",
        category: FaultCategory.ELECTRICAL,
        priority: FaultPriority.MEDIUM,
        status: FaultStatus.CLOSED,
        machineStopped: true,
        isRecurring: false,
        startedAt: new Date(nowMs - 18 * dayMs),
        resolvedAt: new Date(nowMs - 18 * dayMs + 40 * 60 * 1000),
        closedAt: new Date(nowMs - 18 * dayMs + 55 * 60 * 1000),
        downtimeMinutes: 40,
        estimatedCost: 933.33,
        log: {
          type: MaintenanceType.CORRECTIVE,
          summary: "Endüktif konum sensörü soketi temizlendi ve mesafe ayarı yapıldı",
          details: "Sensör kablosu sabitlendi, tüm taret istasyonları hatasız doğrulandı.",
          replacedParts: null,
          durationMinutes: 30,
          cost: 0,
        },
      },
      {
        machineId: latheMachine.id,
        title: "Pano fanı sigorta atması",
        description:
          "Elektrik panosu soğutma fanı devre kesicisi attı, pano içi sıcaklık yükseldi.",
        category: FaultCategory.ELECTRICAL,
        priority: FaultPriority.LOW,
        status: FaultStatus.RESOLVED,
        machineStopped: false,
        isRecurring: false,
        startedAt: new Date(nowMs - 4 * dayMs),
        resolvedAt: new Date(nowMs - 4 * dayMs + 35 * 60 * 1000),
        closedAt: null,
        downtimeMinutes: 35,
        estimatedCost: null,
        log: {
          type: MaintenanceType.CORRECTIVE,
          summary: "Pano fan motoru değiştirildi ve devre kesici yenilendi",
          details: "Sıkışan fan rulmanı aşırı akım çekiyordu, yeni 24V pano fanı takıldı.",
          replacedParts: "24V pano soğutma fanı (1 adet)",
          durationMinutes: 35,
          cost: 540.0,
        },
      },
      // Faz 14 yönetici paneli çoklu ay / çoklu makine / çoklu kategori dağılım verisi (30 gün öncesi, idempotent)
      {
        machineId: pressMachine.id,
        title: "Hidrolik ana silindir basınç düşüşü",
        description:
          "Baskı vuruşu sırasında sistem basıncı 180 bar yerine 125 bar seviyesinde kaldı ve pres koruma duruşuna geçti.",
        category: FaultCategory.HYDRAULIC,
        priority: FaultPriority.HIGH,
        status: FaultStatus.CLOSED,
        machineStopped: true,
        isRecurring: false,
        startedAt: new Date(nowMs - 58 * dayMs),
        resolvedAt: new Date(nowMs - 58 * dayMs + 120 * 60 * 1000),
        closedAt: new Date(nowMs - 58 * dayMs + 145 * 60 * 1000),
        downtimeMinutes: 120,
        estimatedCost: 2200.0,
        log: {
          type: MaintenanceType.CORRECTIVE,
          summary: "Oransal basınç valfi temizlendi ve yüksek basınç keçesi yenilendi",
          details: "Valf gövdesindeki sızdırmazlık halkası değiştirilip 185 bar yük testi yapıldı.",
          replacedParts: "Yüksek basınç keçe takımı (1 set), hidrolik yağ 10L",
          durationMinutes: 95,
          cost: 1350.0,
        },
      },
      {
        machineId: laserMachine.id,
        title: "Kesim kafası kapasitif yükseklik sensörü kalibrasyon hatası",
        description:
          "Sac kesimine başlarken CNC kontrol ünitesi yükseklik sensörü iletişim hatası verdi ve kesim durdu.",
        category: FaultCategory.SOFTWARE,
        priority: FaultPriority.CRITICAL,
        status: FaultStatus.CLOSED,
        machineStopped: true,
        isRecurring: false,
        startedAt: new Date(nowMs - 84 * dayMs),
        resolvedAt: new Date(nowMs - 84 * dayMs + 80 * 60 * 1000),
        closedAt: new Date(nowMs - 84 * dayMs + 100 * 60 * 1000),
        downtimeMinutes: 80,
        estimatedCost: 2933.33,
        log: {
          type: MaintenanceType.CORRECTIVE,
          summary: "Sensör amplifikatör kablosu yenilendi ve CNC yükseklik kalibrasyonu tamamlandı",
          details: "Koaksiyel bağlantı kablosundaki kopukluk giderildi, 4mm sac ile test kesimi doğrulandı.",
          replacedParts: "Seramik sensör halkası ve koaksiyel kablo (1 adet)",
          durationMinutes: 65,
          cost: 980.0,
        },
      },
      {
        machineId: compressorMachine.id,
        title: "Hava tahliye selenoid valfi kaçak uyarısı",
        description:
          "Kompresör yüksüz çalışma geçişinde tahliye hattından sürekli hava kaçırdı ve hat basıncı düştü.",
        category: FaultCategory.PNEUMATIC,
        priority: FaultPriority.MEDIUM,
        status: FaultStatus.CLOSED,
        machineStopped: true,
        isRecurring: false,
        startedAt: new Date(nowMs - 112 * dayMs),
        resolvedAt: new Date(nowMs - 112 * dayMs + 65 * 60 * 1000),
        closedAt: new Date(nowMs - 112 * dayMs + 80 * 60 * 1000),
        downtimeMinutes: 65,
        estimatedCost: 1029.17,
        log: {
          type: MaintenanceType.CORRECTIVE,
          summary: "Tahliye selenoid valf bobini ve diyafram takımı değiştirildi",
          details: "7.5 bar hat basıncında 30 dakika sızdırmazlık testi yapıldı.",
          replacedParts: "Pnömatik selenoid valf tamir takımı (1 adet)",
          durationMinutes: 50,
          cost: 480.0,
        },
      },
    ];

    for (const spec of historicalFaultSpecs) {
      const existingHistorical = await prisma.fault.findFirst({
        where: {
          organizationId: organization.id,
          machineId: spec.machineId,
          title: spec.title,
        },
        select: { id: true },
      });

      if (!existingHistorical) {
        const createdHistorical = await prisma.fault.create({
          data: {
            organizationId: organization.id,
            machineId: spec.machineId,
            reportedById: operator.id,
            assignedToId: technician.id,
            title: spec.title,
            description: spec.description,
            category: spec.category,
            priority: spec.priority,
            status: spec.status,
            machineStopped: spec.machineStopped,
            isRecurring: spec.isRecurring,
            startedAt: spec.startedAt,
            resolvedAt: spec.resolvedAt,
            closedAt: spec.closedAt,
            downtimeMinutes: spec.downtimeMinutes,
            estimatedCost: spec.estimatedCost,
            createdAt: spec.startedAt,
            statusHistory: {
              create: [
                {
                  organizationId: organization.id,
                  changedById: operator.id,
                  fromStatus: null,
                  toStatus: FaultStatus.OPEN,
                  note: "Arıza bildirimi oluşturuldu.",
                  createdAt: spec.startedAt,
                },
                {
                  organizationId: organization.id,
                  changedById: technician.id,
                  fromStatus: FaultStatus.OPEN,
                  toStatus: FaultStatus.RESOLVED,
                  note: spec.log.summary,
                  createdAt: spec.resolvedAt,
                },
              ],
            },
          },
        });

        await prisma.maintenanceLog.create({
          data: {
            organizationId: organization.id,
            machineId: spec.machineId,
            faultId: createdHistorical.id,
            performedById: technician.id,
            type: spec.log.type,
            summary: spec.log.summary,
            details: spec.log.details,
            replacedParts: spec.log.replacedParts,
            durationMinutes: spec.log.durationMinutes,
            cost: spec.log.cost,
            performedAt: spec.resolvedAt,
            createdAt: spec.resolvedAt,
          },
        });
      }
    }

    // CNC-01 için örnek periyodik bakım kaydı (zaman çizelgesinde bakım türü örneği)
    const existingCncPreventiveLog = await prisma.maintenanceLog.findFirst({
      where: {
        organizationId: organization.id,
        machineId: cncMachine.id,
        summary: "Aylık kızak yağlama ve eksen boşluk kontrolü tamamlandı",
      },
      select: { id: true },
    });

    if (!existingCncPreventiveLog) {
      const preventiveAt = new Date(nowMs - 14 * dayMs);
      await prisma.maintenanceLog.create({
        data: {
          organizationId: organization.id,
          machineId: cncMachine.id,
          performedById: technician.id,
          type: MaintenanceType.PREVENTIVE,
          summary: "Aylık kızak yağlama ve eksen boşluk kontrolü tamamlandı",
          details: "X-Y-Z eksen kızak yağlama pompası ve yağ hatları kontrol edildi.",
          replacedParts: "Kızak yağı 5L (ISO VG 68)",
          durationMinutes: 50,
          cost: 620.0,
          performedAt: preventiveAt,
          createdAt: preventiveAt,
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

    // Faz 13 demo planları: geciken (PRS-03) ve ileri tarihli planlı (LZR-04) bakım planları (idempotent)
    const extraMaintenancePlans = [
      {
        machineId: pressMachine.id,
        title: "Hidrolik Yağ Basıncı ve Keçe Kontrolü",
        description:
          "Hidrolik yağ seviyesini, basınç regülatörünü ve silindir keçelerinde sızıntı olup olmadığını kontrol et.",
        intervalDays: 30,
        lastCompletedAt: new Date(nowMs - 34 * dayMs),
        nextDueAt: new Date(nowMs - 4 * dayMs),
        isActive: true,
      },
      {
        machineId: laserMachine.id,
        title: "Optik Lens ve Kesim Nozulu Bakımı",
        description:
          "Koruyucu camı, odak lensini ve kesim nozulunu temizle; soğutma suyu iletkenliğini ölç.",
        intervalDays: 90,
        lastCompletedAt: new Date(nowMs - 20 * dayMs),
        nextDueAt: new Date(nowMs + 70 * dayMs),
        isActive: true,
      },
    ];

    for (const planSpec of extraMaintenancePlans) {
      const existingExtraPlan = await prisma.maintenancePlan.findFirst({
        where: {
          organizationId: organization.id,
          machineId: planSpec.machineId,
          title: planSpec.title,
        },
        select: { id: true },
      });

      if (!existingExtraPlan) {
        await prisma.maintenancePlan.create({
          data: {
            organizationId: organization.id,
            ...planSpec,
          },
        });
      }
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

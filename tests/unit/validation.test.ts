import { describe, expect, it } from "vitest";
import {
  AiConfidenceLevel,
  FaultCategory,
  FaultPriority,
  MachineCriticality,
  MachineStatus,
  UserRole,
} from "@/generated/prisma/enums";
import { buildCsvDocument, escapeCsvCell, sanitizeCsvCell } from "@/lib/csv";
import { resolveAdminDashboardDateRange } from "@/lib/validation/admin-dashboard";
import {
  aiAnalysisOutputSchema,
  enforceMandatorySafetyWarnings,
  MANDATORY_ENERGY_ISOLATION_WARNING,
} from "@/lib/validation/ai-analysis";
import {
  createOrganizationSlug,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  resolveRegisterQueryState,
  sanitizeRedirectPath,
} from "@/lib/validation/auth";
import {
  assignedFaultsQuerySchema,
  faultReportFormSchema,
  faultResolutionFormSchema,
  updateFaultCategorySchema,
} from "@/lib/validation/faults";
import { machineFormSchema } from "@/lib/validation/machines";
import {
  completeMaintenancePlanSchema,
  maintenancePlanFormSchema,
} from "@/lib/validation/maintenance-plans";
import {
  notificationPatchBodySchema,
  notificationPreferencesSchema,
} from "@/lib/validation/notifications";
import { isStrongQrToken, qrTokenSchema } from "@/lib/validation/qr";
import {
  acceptInvitationSchema,
  createInvitationSchema,
  extractInvitationToken,
} from "@/lib/validation/users";

describe("Kimlik doğrulama Zod şemaları ve açık yönlendirme (Open Redirect) koruması", () => {
  it("geçerli kayıt verisini kabul eder, kısa veya rakamsız parolayı reddeder", () => {
    const valid = registerSchema.safeParse({
      organizationName: "Bartın Metal Atölyesi",
      sector: "Metal İşleme",
      fullName: "Ahmet Yılmaz",
      email: "  Yonetici@BartinMetal.DEMO ",
      password: "GucluParola123",
      confirmPassword: "GucluParola123",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("yonetici@bartinmetal.demo");
      expect(valid.data.accountType).toBe("ADMIN");
    }

    const techValid = registerSchema.safeParse({
      accountType: "TECHNICIAN",
      organizationName: "Kaya Bakım Servisi",
      fullName: "Mustafa Kaya",
      email: "mustafa@kaya.com",
      password: "GucluParola123",
      confirmPassword: "GucluParola123",
    });
    expect(techValid.success).toBe(true);
    if (techValid.success) {
      expect(techValid.data.accountType).toBe("TECHNICIAN");
    }

    const invalidType = registerSchema.safeParse({
      accountType: "SUPERADMIN",
      organizationName: "Test",
      fullName: "Test Kullanıcı",
      email: "test@ornek.com",
      password: "GucluParola123",
      confirmPassword: "GucluParola123",
    });
    expect(invalidType.success).toBe(false);

    expect(
      extractInvitationToken(
        "https://atolye-asistani-kappa.vercel.app/davet/abc12345678901234567890"
      )
    ).toBe("abc12345678901234567890");
    expect(extractInvitationToken("abc12345678901234567890")).toBe("abc12345678901234567890");

    const weakPass = registerSchema.safeParse({
      organizationName: "Test",
      fullName: "Ali Veli",
      email: "ali@test.com",
      password: "sadeceharf",
      confirmPassword: "sadeceharf",
    });
    expect(weakPass.success).toBe(false);

    const mismatch = registerSchema.safeParse({
      organizationName: "Test",
      fullName: "Ali Veli",
      email: "ali@test.com",
      password: "Parola123",
      confirmPassword: "Parola124",
    });
    expect(mismatch.success).toBe(false);
  });

  it("giriş ve parola sıfırlama şemalarını doğrular", () => {
    expect(loginSchema.safeParse({ email: "invalid", password: "" }).success).toBe(false);
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "secret" }).success
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({
        token: "kisa",
        password: "Parola123",
        confirmPassword: "Parola123",
      }).success
    ).toBe(false);
  });

  it("sanitizeRedirectPath harici ve protokol-göreli URL'leri engeller", () => {
    expect(sanitizeRedirectPath("/panel/arizalar?durum=OPEN")).toBe(
      "/panel/arizalar?durum=OPEN"
    );
    expect(sanitizeRedirectPath("https://evil.example/phish")).toBe("/panel");
    expect(sanitizeRedirectPath("//evil.example/phish")).toBe("/panel");
    expect(sanitizeRedirectPath("/\\evil.example")).toBe("/panel");
    expect(sanitizeRedirectPath("")).toBe("/panel");
    expect(sanitizeRedirectPath(null)).toBe("/panel");
  });

  it("Türkçe işletme adlarından güvenli slug üretir", () => {
    expect(createOrganizationSlug("Çağdaş İmalat & Öğütme Şti.")).toBe(
      "cagdas-imalat-ogutme-sti"
    );
    expect(createOrganizationSlug("!!!")).toBe("atolye");
  });

  it("kayıt sayfası rol ve davet sorgu parametrelerini doğru çözümler", () => {
    expect(resolveRegisterQueryState({})).toEqual({
      initialTab: "ADMIN",
      initialTechMode: "NEW_ACCOUNT",
    });
    expect(resolveRegisterQueryState({ rol: "teknisyen" })).toEqual({
      initialTab: "TECHNICIAN",
      initialTechMode: "NEW_ACCOUNT",
    });
    expect(resolveRegisterQueryState({ rol: "teknisyen", mod: "davet" })).toEqual({
      initialTab: "TECHNICIAN",
      initialTechMode: "INVITE_JOIN",
    });
    expect(resolveRegisterQueryState({ mod: "DAVET" })).toEqual({
      initialTab: "TECHNICIAN",
      initialTechMode: "INVITE_JOIN",
    });
    expect(resolveRegisterQueryState({ rol: "gecersiz" })).toEqual({
      initialTab: "ADMIN",
      initialTechMode: "NEW_ACCOUNT",
    });
  });
});

describe("Makine ve arıza Zod şemaları", () => {
  it("machineFormSchema kodu büyük harfe çevirir, virgüllü TL maliyetini kabul eder ve geçersiz tarihi reddeder", () => {
    const ok = machineFormSchema.safeParse({
      name: "CNC Torna",
      code: "trn-09",
      serialNumber: "SN-123",
      brand: "Goodway",
      model: "GS-260",
      location: "Hat A",
      installedAt: "2024-05-15",
      criticality: MachineCriticality.HIGH,
      status: MachineStatus.ACTIVE,
      hourlyDowntimeCost: "1450,75",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.code).toBe("TRN-09");
      expect(ok.data.hourlyDowntimeCost).toBe(1450.75);
    }

    // Geçersiz takvim tarihi (30 Şubat)
    const invalidDate = machineFormSchema.safeParse({
      name: "CNC Torna",
      code: "TRN-10",
      serialNumber: "",
      brand: "",
      model: "",
      location: "",
      installedAt: "2026-02-30",
      criticality: MachineCriticality.MEDIUM,
      status: MachineStatus.ACTIVE,
      hourlyDowntimeCost: "",
    });
    expect(invalidDate.success).toBe(false);

    // Negatif saatlik maliyet
    const negativeCost = machineFormSchema.safeParse({
      name: "CNC Torna",
      code: "TRN-10",
      serialNumber: "",
      brand: "",
      model: "",
      location: "",
      installedAt: "",
      criticality: MachineCriticality.MEDIUM,
      status: MachineStatus.ACTIVE,
      hourlyDowntimeCost: "-50",
    });
    expect(negativeCost.success).toBe(false);
  });

  it("faultReportFormSchema boş başlık, gelecek tarih ve 30 günden eski tarihi reddeder", () => {
    const valid = faultReportFormSchema.safeParse({
      machineId: "clxmachine123456",
      title: "Hidrolik basınç düşüşü",
      description: "Baskı sırasında basınç 120 bar altına düştü.",
      priority: FaultPriority.HIGH,
      machineStopped: "true",
      startedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.machineStopped).toBe(true);
    }

    const futureDate = faultReportFormSchema.safeParse({
      machineId: "clxmachine123456",
      title: "Gelecek arıza",
      description: "Gelecek tarihe ait bildirim denemesi.",
      priority: FaultPriority.LOW,
      machineStopped: false,
      startedAt: new Date(Date.now() + 2 * 3_600_000).toISOString(),
    });
    expect(futureDate.success).toBe(false);

    const tooOld = faultReportFormSchema.safeParse({
      machineId: "clxmachine123456",
      title: "Çok eski arıza",
      description: "45 gün önceki tarih denemesi.",
      priority: FaultPriority.LOW,
      machineStopped: false,
      startedAt: new Date(Date.now() - 45 * 24 * 3_600_000).toISOString(),
    });
    expect(tooOld.success).toBe(false);
  });

  it("faultResolutionFormSchema işçilik dakikasını sıkı doğrular", () => {
    expect(
      faultResolutionFormSchema.safeParse({
        faultId: "clxfault12345",
        summary: "Filtre değiştirildi ve basınç test edildi",
        laborMinutes: "45",
        markAsResolved: true,
      }).success
    ).toBe(true);

    expect(
      faultResolutionFormSchema.safeParse({
        faultId: "clxfault12345",
        summary: "Filtre değiştirildi",
        laborMinutes: "0",
        markAsResolved: true,
      }).success
    ).toBe(false);

    expect(
      faultResolutionFormSchema.safeParse({
        faultId: "clxfault12345",
        summary: "Filtre değiştirildi",
        laborMinutes: "12.5",
        markAsResolved: true,
      }).success
    ).toBe(false);
  });

  it("updateFaultCategorySchema geçerli kategorileri kabul edip geçersizleri reddeder", () => {
    expect(
      updateFaultCategorySchema.safeParse({
        faultId: "clxfault12345",
        category: FaultCategory.HYDRAULIC,
      }).success
    ).toBe(true);

    expect(
      updateFaultCategorySchema.safeParse({
        faultId: "clxfault12345",
        category: "INVALID_CAT",
      }).success
    ).toBe(false);
  });

  it("assignedFaultsQuerySchema gelen yeni arızalar havuzu (havuz) sekmesini destekler", () => {
    expect(assignedFaultsQuerySchema.parse({ durum: "havuz" }).durum).toBe("havuz");
    expect(assignedFaultsQuerySchema.parse({ durum: "aktif" }).durum).toBe("aktif");
    expect(assignedFaultsQuerySchema.parse({ durum: "gecersiz" }).durum).toBe("aktif");
  });
});

describe("Yapay zekâ çıktısı doğrulaması ve zorunlu güvenlik uyarısı", () => {
  it("geçerli AI çıktısını kabul eder ve elektrik/basınç riskinde enerji kesme uyarısını garanti eder", () => {
    const raw = {
      suggestedCategory: FaultCategory.ELECTRICAL,
      suggestedPriority: FaultPriority.HIGH,
      confidenceLevel: AiConfidenceLevel.MEDIUM,
      summary: "Pano sigortası aşırı akım nedeniyle devre dışı kalmış görünüyor.",
      probableCauses: ["Fan motoru rulmanı sıkışmış olabilir"],
      suggestedSteps: ["Motor akımını pens ampermetre ile ölçün"],
      safetyWarnings: ["Yalıtkan eldiven kullanın"],
    };

    const parsed = aiAnalysisOutputSchema.parse(raw);
    const enforced = enforceMandatorySafetyWarnings(parsed, "Elektrik panosu sigorta attı");

    expect(enforced.safetyWarnings[0]).toBe(MANDATORY_ENERGY_ISOLATION_WARNING);
    expect(enforced.safetyWarnings).toHaveLength(2);
  });

  it("halihazırda enerji kesme uyarısı varsa çift ekleme yapmaz", () => {
    const parsed = aiAnalysisOutputSchema.parse({
      suggestedCategory: FaultCategory.HYDRAULIC,
      suggestedPriority: FaultPriority.CRITICAL,
      confidenceLevel: AiConfidenceLevel.HIGH,
      summary: "Yüksek basınç hattında sızıntı tespit edildi.",
      probableCauses: ["Keçe aşınması"],
      suggestedSteps: ["Hortum bağlantısını yenileyin"],
      safetyWarnings: ["Önce enerjiyi kes ve hidrolik basıncı boşalt."],
    });

    const enforced = enforceMandatorySafetyWarnings(parsed, "Hidrolik pres basınç kaçağı");
    expect(enforced.safetyWarnings).toHaveLength(1);
  });

  it("boş neden/adım içeren eksik AI çıktısını reddeder", () => {
    const invalid = aiAnalysisOutputSchema.safeParse({
      suggestedCategory: FaultCategory.MECHANICAL,
      suggestedPriority: FaultPriority.LOW,
      confidenceLevel: AiConfidenceLevel.LOW,
      summary: "Kısa",
      probableCauses: [],
      suggestedSteps: [],
    });
    expect(invalid.success).toBe(false);
  });
});

describe("Bakım planı, yönetici paneli, kullanıcı, bildirim, QR ve CSV doğrulamaları", () => {
  it("periyodik bakım planı ve tamamlama şemalarını doğrular", () => {
    expect(
      maintenancePlanFormSchema.safeParse({
        machineId: "cmachine12345",
        title: "Aylık yağ değişimi",
        intervalDays: "30",
        nextDueAt: "2026-12-31",
      }).success
    ).toBe(true);

    expect(
      maintenancePlanFormSchema.safeParse({
        machineId: "cmachine12345",
        title: "Geçersiz periyot",
        intervalDays: "0",
        nextDueAt: "2026-12-31",
      }).success
    ).toBe(false);

    const completed = completeMaintenancePlanSchema.safeParse({
      planId: "cmplan123456",
      summary: "Yağ ve filtre değişimi yapıldı",
      durationMinutes: "40",
      cost: "650,50",
    });
    expect(completed.success).toBe(true);
    if (completed.success) {
      expect(completed.data.cost).toBe(650.5);
    }
  });

  it("yönetici paneli tarih aralığı doğrulaması geçersiz/ters/366+ gün aralıkları yakalar", () => {
    const fixedNow = new Date("2026-12-25T12:00:00Z");

    const ok = resolveAdminDashboardDateRange(
      { aralik: "ozel", baslangic: "2026-11-01", bitis: "2026-11-30" },
      fixedNow
    );
    expect(ok.validationError).toBeNull();
    expect(ok.dayCount).toBe(30);

    const inverted = resolveAdminDashboardDateRange(
      { aralik: "ozel", baslangic: "2026-12-10", bitis: "2026-12-01" },
      fixedNow
    );
    expect(inverted.validationError).toContain("sonra olamaz");

    const tooLong = resolveAdminDashboardDateRange(
      { aralik: "ozel", baslangic: "2024-01-01", bitis: "2026-12-01" },
      fixedNow
    );
    expect(tooLong.validationError).toContain("366 gün");
  });

  it("davet, bildirim ve QR token şemalarını doğrular", () => {
    expect(
      createInvitationSchema.safeParse({
        email: "yeni@atolye.demo",
        role: UserRole.TECHNICIAN,
      }).success
    ).toBe(true);

    expect(
      acceptInvitationSchema.safeParse({
        token: "short",
        fullName: "Ali",
        password: "Parola123",
        confirmPassword: "Parola123",
      }).success
    ).toBe(false);

    expect(
      notificationPatchBodySchema.safeParse({ action: "mark_all_read" }).success
    ).toBe(true);
    expect(
      notificationPreferencesSchema.safeParse({
        inAppMaintenanceDue: true,
        inAppMaintenanceOverdue: true,
        inAppFaultAlerts: true,
        emailEnabled: false,
        emailMaintenanceDue: false,
        emailMaintenanceOverdue: false,
        reminderDaysBefore: 45,
      }).success
    ).toBe(false);

    expect(qrTokenSchema.safeParse("abc_DEF-0123456789abcdef").success).toBe(true);
    expect(qrTokenSchema.safeParse("../etc/passwd").success).toBe(false);
    expect(isStrongQrToken("qr-demo-01")).toBe(false);
    expect(isStrongQrToken("A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6")).toBe(true);
  });

  it("CSV formül enjeksiyonuna karşı tehlikeli önekleri tek tırnakla etkisizleştirir", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvCell("+1+1")).toBe("'+1+1");
    expect(sanitizeCsvCell("-2+3")).toBe("'-2+3");
    expect(sanitizeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(sanitizeCsvCell("  =HYPERLINK()")).toBe("'  =HYPERLINK()");
    expect(escapeCsvCell('CNC, "Torna"')).toBe('"CNC, ""Torna"""');

    const csv = buildCsvDocument(["Başlık", "Değer"], [["Test", "=1+1"]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("'=1+1");
  });
});

import { describe, expect, it } from "vitest";
import {
  computeEstimatedDowntimeCost,
  computeTotalMaintenanceCost,
  resolveEffectiveHourlyRate,
  roundCurrency,
  toPositiveFiniteNumber,
} from "@/lib/cost-calculation";
import { calculateDowntimeMinutes } from "@/lib/fault-workflow";

describe("Duruş ve bakım maliyeti hesaplamaları (src/lib/cost-calculation.ts)", () => {
  it("sayısal, string ve Prisma Decimal benzeri pozitif değerleri çözümler", () => {
    expect(toPositiveFiniteNumber(1800)).toBe(1800);
    expect(toPositiveFiniteNumber("1250.5")).toBe(1250.5);
    expect(toPositiveFiniteNumber({ toNumber: () => 950.25 })).toBe(950.25);

    expect(toPositiveFiniteNumber(0)).toBeNull();
    expect(toPositiveFiniteNumber(-100)).toBeNull();
    expect(toPositiveFiniteNumber(Number.NaN)).toBeNull();
    expect(toPositiveFiniteNumber(null)).toBeNull();
    expect(toPositiveFiniteNumber(undefined)).toBeNull();
  });

  it("saatlik maliyet önceliğinde önce makine, yoksa işletme değerini kullanır", () => {
    expect(
      resolveEffectiveHourlyRate({
        machineHourlyCost: 1800,
        organizationHourlyCost: 1250,
      })
    ).toEqual({ hourlyRate: 1800, usesOrganizationFallback: false });

    expect(
      resolveEffectiveHourlyRate({
        machineHourlyCost: null,
        organizationHourlyCost: 1250,
      })
    ).toEqual({ hourlyRate: 1250, usesOrganizationFallback: true });

    expect(
      resolveEffectiveHourlyRate({
        machineHourlyCost: 0,
        organizationHourlyCost: 0,
      })
    ).toEqual({ hourlyRate: null, usesOrganizationFallback: false });
  });

  it("makine durmadıysa veya duruş süresi 0 ise tahmini duruş maliyeti null döner", () => {
    expect(
      computeEstimatedDowntimeCost({
        machineStopped: false,
        downtimeMinutes: 90,
        machineHourlyCost: 1800,
        orgHourlyCost: 1250,
      })
    ).toBeNull();

    expect(
      computeEstimatedDowntimeCost({
        machineStopped: true,
        downtimeMinutes: 0,
        machineHourlyCost: 1800,
        orgHourlyCost: 1250,
      })
    ).toBeNull();
  });

  it("duruş süresini saatlik maliyetle çarpıp 2 ondalık basamağa doğru yuvarlar", () => {
    // 95 dk @ 1800 TL/saat = 2850 TL
    expect(
      computeEstimatedDowntimeCost({
        machineStopped: true,
        downtimeMinutes: 95,
        machineHourlyCost: { toNumber: () => 1800 },
        orgHourlyCost: 1250,
      })
    ).toBe(2850);

    // 40 dk @ 1400 TL/saat = 933.33 TL
    expect(
      computeEstimatedDowntimeCost({
        machineStopped: true,
        downtimeMinutes: 40,
        machineHourlyCost: 1400,
        orgHourlyCost: 1250,
      })
    ).toBe(933.33);

    // 65 dk @ 950 TL/saat = 1029.17 TL (işletme fallback ile)
    expect(
      computeEstimatedDowntimeCost({
        machineStopped: true,
        downtimeMinutes: 65,
        machineHourlyCost: null,
        orgHourlyCost: 950,
      })
    ).toBe(1029.17);
  });

  it("toplam bakım maliyetini (duruş + parça) tutarlı biçimde hesaplar", () => {
    const result = computeTotalMaintenanceCost({
      downtimeMinutes: 90,
      hourlyRate: 1250,
      partsCost: 420.55,
    });

    expect(result).toEqual({
      downtimeHours: 1.5,
      downtimeCost: 1875,
      partsCost: 420.55,
      totalCost: 2295.55,
    });
  });

  it("negatif veya geçersiz toplam maliyet girdilerini sıfıra çeker", () => {
    expect(
      computeTotalMaintenanceCost({
        downtimeMinutes: -30,
        hourlyRate: -500,
        partsCost: Number.NaN,
      })
    ).toEqual({
      downtimeHours: 0,
      downtimeCost: 0,
      partsCost: 0,
      totalCost: 0,
    });
    expect(roundCurrency(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("başlangıç ve bitiş tarihlerinden duruş dakikasını hesaplar", () => {
    const start = new Date("2026-10-01T08:00:00Z");
    const end = new Date("2026-10-01T09:35:00Z");
    expect(calculateDowntimeMinutes(start, end)).toBe(95);
    expect(calculateDowntimeMinutes(end, start)).toBe(0);
  });
});

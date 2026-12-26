/**
 * Arıza duruş ve bakım maliyeti hesaplama yardımcıları.
 * - Saatlik maliyet önceliği: makineye özel `hourlyDowntimeCost`, tanımlı değilse işletme varsayılanı.
 * - Duruş maliyeti: `(downtimeMinutes / 60) * hourlyRate` (2 ondalık basamağa yuvarlanır).
 * - Toplam tahmini maliyet: `duruş maliyeti + parça / bakım gideri`.
 */

export type NumericLike =
  | number
  | string
  | { toNumber(): number }
  | null
  | undefined;

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundHours(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function toPositiveFiniteNumber(value: NumericLike): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : typeof value === "object" && "toNumber" in value
          ? value.toNumber()
          : Number(value);

  if (!Number.isFinite(numeric) || numeric <= 0) {
    return null;
  }
  return numeric;
}

export function resolveEffectiveHourlyRate(params: {
  machineHourlyCost: NumericLike;
  organizationHourlyCost: NumericLike;
}): {
  hourlyRate: number | null;
  usesOrganizationFallback: boolean;
} {
  const machineRate = toPositiveFiniteNumber(params.machineHourlyCost);
  if (machineRate !== null) {
    return { hourlyRate: machineRate, usesOrganizationFallback: false };
  }

  const orgRate = toPositiveFiniteNumber(params.organizationHourlyCost);
  if (orgRate !== null) {
    return { hourlyRate: orgRate, usesOrganizationFallback: true };
  }

  return { hourlyRate: null, usesOrganizationFallback: false };
}

export function computeEstimatedDowntimeCost(params: {
  machineStopped: boolean;
  downtimeMinutes: number;
  machineHourlyCost: NumericLike;
  orgHourlyCost: NumericLike;
}): number | null {
  if (
    !params.machineStopped ||
    !Number.isFinite(params.downtimeMinutes) ||
    params.downtimeMinutes <= 0
  ) {
    return null;
  }

  const { hourlyRate } = resolveEffectiveHourlyRate({
    machineHourlyCost: params.machineHourlyCost,
    organizationHourlyCost: params.orgHourlyCost,
  });

  if (hourlyRate === null) {
    return null;
  }

  return roundCurrency((params.downtimeMinutes / 60) * hourlyRate);
}

export function computeTotalMaintenanceCost(params: {
  downtimeMinutes: number;
  hourlyRate: number;
  partsCost: number;
}): {
  downtimeHours: number;
  downtimeCost: number;
  partsCost: number;
  totalCost: number;
} {
  const safeMinutes =
    Number.isFinite(params.downtimeMinutes) && params.downtimeMinutes > 0
      ? params.downtimeMinutes
      : 0;
  const safeRate =
    Number.isFinite(params.hourlyRate) && params.hourlyRate > 0
      ? params.hourlyRate
      : 0;
  const safeParts =
    Number.isFinite(params.partsCost) && params.partsCost > 0
      ? roundCurrency(params.partsCost)
      : 0;

  const downtimeHours = roundHours(safeMinutes / 60);
  const downtimeCost = roundCurrency((safeMinutes / 60) * safeRate);
  const totalCost = roundCurrency(downtimeCost + safeParts);

  return {
    downtimeHours,
    downtimeCost,
    partsCost: safeParts,
    totalCost,
  };
}

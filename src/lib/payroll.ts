// Pure Australian payroll calculation helpers (no DB/React imports).
// All money is integer AUD cents, rates/multipliers are integer basis points
// (10000 bps = 1.0x), durations are integer minutes and dates are local
// Australia/Sydney calendar dates unless a timezone is supplied.

import { utcToLocal, DEFAULT_TIMEZONE } from "./rostering";

export interface PayrollSettings {
  superRateBps: number;
  overtimeThresholdMinutes: number;
  overtimeMultiplierBps: number;
  weekdayMultiplierBps: number;
  saturdayMultiplierBps: number;
  sundayMultiplierBps: number;
  publicHolidayMultiplierBps: number;
  medicareLevyBps: number;
}

export interface TaxBracket {
  taxYear: string;
  lowerBoundCents: number;
  upperBoundCents: number | null;
  baseTaxCents: number;
  rateBps: number;
}

export type DayType = "public_holiday" | "saturday" | "sunday" | "weekday";

export const DEFAULT_PAYROLL_SETTINGS: PayrollSettings = {
  superRateBps: 1200,
  overtimeThresholdMinutes: 480,
  overtimeMultiplierBps: 15000,
  weekdayMultiplierBps: 10000,
  saturdayMultiplierBps: 12500,
  sundayMultiplierBps: 15000,
  publicHolidayMultiplierBps: 25000,
  medicareLevyBps: 200,
};

export const DEFAULT_TAX_BRACKETS: TaxBracket[] = [
  { taxYear: "2025-26", lowerBoundCents: 0, upperBoundCents: 1820000, baseTaxCents: 0, rateBps: 0 },
  { taxYear: "2025-26", lowerBoundCents: 1820000, upperBoundCents: 4500000, baseTaxCents: 0, rateBps: 1600 },
  {
    taxYear: "2025-26",
    lowerBoundCents: 4500000,
    upperBoundCents: 13500000,
    baseTaxCents: 428800,
    rateBps: 3000,
  },
  {
    taxYear: "2025-26",
    lowerBoundCents: 13500000,
    upperBoundCents: 19000000,
    baseTaxCents: 3128800,
    rateBps: 3700,
  },
  {
    taxYear: "2025-26",
    lowerBoundCents: 19000000,
    upperBoundCents: null,
    baseTaxCents: 5163800,
    rateBps: 4500,
  },
];

/** Exact half-up rounding for non-negative numerator/denominator integers. */
export function roundHalfUpRatio(numerator: number, denominator: number): number {
  if (numerator <= 0 || denominator <= 0) return 0;
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

function parseDateUtc(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, (month ?? 1) - 1, day ?? 1);
}

/** Inclusive calendar days between two local dates; 0 when end < start or invalid. */
export function getPeriodDays(startDate: string, endDate: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return 0;
  const start = parseDateUtc(startDate);
  const end = parseDateUtc(endDate);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.round((end - start) / 86_400_000) + 1;
}

/** Public holiday > Saturday > Sunday > weekday, derived from the calendar date. */
export function classifyDayType(date: string, publicHolidays: string[] = []): DayType {
  if (publicHolidays.includes(date)) return "public_holiday";
  const [year, month, day] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1)).getUTCDay();
  if (dow === 6) return "saturday";
  if (dow === 0) return "sunday";
  return "weekday";
}

export interface EntrySegmentInput {
  startedAt: string;
  endedAt: string;
  breakMinutes?: number;
  timezone?: string;
  publicHolidays?: string[];
}

export interface EntrySegment {
  workDate: string;
  dayType: DayType;
  minutes: number;
}

/**
 * Allocate payable minutes (elapsed - break) sequentially forward from the local
 * start instant across local midnight boundaries in `timezone`, using real
 * elapsed minutes so DST transitions are handled by the local calendar date.
 */
export function allocateEntrySegments({
  startedAt,
  endedAt,
  breakMinutes = 0,
  timezone = DEFAULT_TIMEZONE,
  publicHolidays = [],
}: EntrySegmentInput): EntrySegment[] {
  const startMs = Date.parse(startedAt);
  const endMs = Date.parse(endedAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return [];
  const elapsedMinutes = Math.floor((endMs - startMs) / 60_000);
  const payableMinutes = elapsedMinutes - breakMinutes;
  if (payableMinutes <= 0) return [];

  const segments: EntrySegment[] = [];
  let currentDate: string | null = null;
  for (let minute = 0; minute < payableMinutes; minute += 1) {
    const instant = new Date(startMs + minute * 60_000).toISOString();
    const workDate = utcToLocal(instant, timezone).date;
    if (currentDate !== null && segments.length > 0 && segments[segments.length - 1].workDate === workDate) {
      segments[segments.length - 1].minutes += 1;
    } else {
      currentDate = workDate;
      segments.push({
        workDate,
        dayType: classifyDayType(workDate, publicHolidays),
        minutes: 1,
      });
    }
  }
  return segments;
}

export interface PaygEstimateInput {
  taxableGrossCents: number;
  periodDays: number;
  taxBrackets?: TaxBracket[];
  medicareLevyBps?: number;
}

export interface PaygEstimateResult {
  annualisedTaxableCents: number;
  annualTaxCents: number;
  medicareLevyCents: number;
  annualPaygCents: number;
  paygCents: number;
}

export function calculatePaygEstimate({
  taxableGrossCents,
  periodDays,
  taxBrackets = DEFAULT_TAX_BRACKETS,
  medicareLevyBps = 200,
}: PaygEstimateInput): PaygEstimateResult {
  if (!Number.isInteger(taxableGrossCents) || taxableGrossCents <= 0 || periodDays <= 0) {
    return {
      annualisedTaxableCents: 0,
      annualTaxCents: 0,
      medicareLevyCents: 0,
      annualPaygCents: 0,
      paygCents: 0,
    };
  }

  const annualisedNumerator = taxableGrossCents * 365;
  const annualisedTaxableCents = roundHalfUpRatio(annualisedNumerator, periodDays);

  let bracket: TaxBracket | null = null;
  for (const candidate of taxBrackets) {
    if (candidate.lowerBoundCents * periodDays <= annualisedNumerator) {
      if (!bracket || candidate.lowerBoundCents > bracket.lowerBoundCents) {
        bracket = candidate;
      }
    }
  }
  if (!bracket) bracket = taxBrackets[0] ?? DEFAULT_TAX_BRACKETS[0];

  const overNumerator = Math.max(
    0,
    annualisedNumerator - bracket.lowerBoundCents * periodDays,
  );
  const annualTaxNumerator =
    bracket.baseTaxCents * 10000 * periodDays + bracket.rateBps * overNumerator;
  const annualTaxCents = roundHalfUpRatio(annualTaxNumerator, 10000 * periodDays);
  const medicareAnnualNumerator = medicareLevyBps * taxableGrossCents * 365;
  const medicareLevyCents = roundHalfUpRatio(medicareAnnualNumerator, 10000 * periodDays);
  const annualPaygCents = annualTaxCents + medicareLevyCents;

  // Exact de-annualisation: (annualTax + annualMedicare) * periodDays / 365.
  const paygNumerator =
    annualTaxNumerator + medicareLevyBps * taxableGrossCents * 365;
  const paygCents = roundHalfUpRatio(paygNumerator, 10000 * 365);

  return {
    annualisedTaxableCents,
    annualTaxCents,
    medicareLevyCents,
    annualPaygCents,
    paygCents,
  };
}

export interface PayslipEntryInput {
  id?: number;
  startedAt: string;
  endedAt: string;
  breakMinutes?: number;
}

export interface PayslipAdjustmentInput {
  type: "allowance" | "deduction";
  label: string;
  amountCents: number;
}

export interface PayslipDay {
  workDate: string;
  dayType: DayType;
  minutes: number;
  ordinaryMinutes: number;
  overtimeMinutes: number;
  ordinaryPayCents: number;
  overtimePayCents: number;
}

export interface PayslipCalculation {
  periodStart: string;
  periodEnd: string;
  periodDays: number;
  hourlyRateCents: number;
  ordinaryMinutes: number;
  overtimeMinutes: number;
  ordinaryPayCents: number;
  overtimePayCents: number;
  allowancesCents: number;
  deductionsCents: number;
  grossCents: number;
  taxableGrossCents: number;
  superCents: number;
  paygCents: number;
  netCents: number;
  days: PayslipDay[];
}

export interface PayCategoryRates {
  normalRateCents: number;
  sundayRateCents: number;
  publicHolidayRateCents: number;
}

export interface PayslipCalculationInput {
  hourlyRateCents: number;
  periodStart: string;
  periodEnd: string;
  entries: PayslipEntryInput[];
  adjustments?: PayslipAdjustmentInput[];
  settings?: Partial<PayrollSettings>;
  publicHolidays?: string[];
  taxBrackets?: TaxBracket[];
  timezone?: string;
  categoryRates?: PayCategoryRates | null;
}

function categoryRateForDayType(dayType: DayType, rates: PayCategoryRates): number {
  switch (dayType) {
    case "public_holiday":
      return rates.publicHolidayRateCents;
    case "sunday":
      return rates.sundayRateCents;
    default:
      return rates.normalRateCents;
  }
}

function multiplierForDayType(dayType: DayType, settings: PayrollSettings): number {
  switch (dayType) {
    case "public_holiday":
      return settings.publicHolidayMultiplierBps;
    case "saturday":
      return settings.saturdayMultiplierBps;
    case "sunday":
      return settings.sundayMultiplierBps;
    default:
      return settings.weekdayMultiplierBps;
  }
}

export function calculatePayslip({
  hourlyRateCents,
  periodStart,
  periodEnd,
  entries,
  adjustments = [],
  settings = {},
  publicHolidays = [],
  taxBrackets = DEFAULT_TAX_BRACKETS,
  timezone = DEFAULT_TIMEZONE,
  categoryRates = null,
}: PayslipCalculationInput): PayslipCalculation {
  const merged: PayrollSettings = { ...DEFAULT_PAYROLL_SETTINGS, ...settings };
  const periodDays = getPeriodDays(periodStart, periodEnd);

  const minutesByDate = new Map<string, number>();
  for (const entry of entries) {
    const segments = allocateEntrySegments({
      startedAt: entry.startedAt,
      endedAt: entry.endedAt,
      breakMinutes: entry.breakMinutes ?? 0,
      timezone,
      publicHolidays,
    });
    for (const segment of segments) {
      minutesByDate.set(
        segment.workDate,
        (minutesByDate.get(segment.workDate) ?? 0) + segment.minutes,
      );
    }
  }

  const days: PayslipDay[] = Array.from(minutesByDate.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([workDate, minutes]) => {
      const dayType = classifyDayType(workDate, publicHolidays);
      const ordinaryMinutes = Math.min(minutes, merged.overtimeThresholdMinutes);
      const overtimeMinutes = minutes - ordinaryMinutes;
      let ordinaryPayCents: number;
      let overtimePayCents: number;
      if (categoryRates) {
        const dayRateCents = categoryRateForDayType(dayType, categoryRates);
        ordinaryPayCents = roundHalfUpRatio(ordinaryMinutes * dayRateCents, 60);
        overtimePayCents = roundHalfUpRatio(
          overtimeMinutes * dayRateCents * merged.overtimeMultiplierBps,
          60 * 10000,
        );
      } else {
        const multiplier = multiplierForDayType(dayType, merged);
        ordinaryPayCents = roundHalfUpRatio(
          ordinaryMinutes * hourlyRateCents * multiplier,
          60 * 10000,
        );
        overtimePayCents = roundHalfUpRatio(
          overtimeMinutes * hourlyRateCents * merged.overtimeMultiplierBps * multiplier,
          60 * 10000 * 10000,
        );
      }
      return {
        workDate,
        dayType,
        minutes,
        ordinaryMinutes,
        overtimeMinutes,
        ordinaryPayCents,
        overtimePayCents,
      };
    });

  const ordinaryMinutes = days.reduce((sum, day) => sum + day.ordinaryMinutes, 0);
  const overtimeMinutes = days.reduce((sum, day) => sum + day.overtimeMinutes, 0);
  const ordinaryPayCents = days.reduce((sum, day) => sum + day.ordinaryPayCents, 0);
  const overtimePayCents = days.reduce((sum, day) => sum + day.overtimePayCents, 0);

  let allowancesCents = 0;
  let deductionsCents = 0;
  for (const adjustment of adjustments) {
    if (adjustment.type === "allowance") {
      allowancesCents += adjustment.amountCents;
    } else if (adjustment.type === "deduction") {
      deductionsCents += adjustment.amountCents;
    }
  }

  const grossCents = ordinaryPayCents + overtimePayCents + allowancesCents;
  const taxableGrossCents = grossCents;
  const superCents = roundHalfUpRatio(merged.superRateBps * ordinaryPayCents, 10000);
  const paygCents = calculatePaygEstimate({
    taxableGrossCents,
    periodDays,
    taxBrackets,
    medicareLevyBps: merged.medicareLevyBps,
  }).paygCents;
  const netCents = taxableGrossCents - paygCents - deductionsCents;

  return {
    periodStart,
    periodEnd,
    periodDays,
    hourlyRateCents,
    ordinaryMinutes,
    overtimeMinutes,
    ordinaryPayCents,
    overtimePayCents,
    allowancesCents,
    deductionsCents,
    grossCents,
    taxableGrossCents,
    superCents,
    paygCents,
    netCents,
    days,
  };
}

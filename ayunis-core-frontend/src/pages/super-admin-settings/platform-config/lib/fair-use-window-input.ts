import type {
  FairUseWindowDto,
  FairUseWindowsDto,
} from '@ayunis/api-client/schemas';
import type {
  FairUseWindowFormValues,
  FairUseWindowName,
  FairUseWindowsFormValues,
} from '@/pages/super-admin-settings/platform-config/model/types';

const HOUR_MS = 3_600_000;

const FAIR_USE_WINDOW_UNIT_MS: Record<FairUseWindowName, number> = {
  short: HOUR_MS,
  long: 24 * HOUR_MS,
};

export function isValidFairUseWindowInput(input: string): boolean {
  const trimmed = input.trim();
  if (trimmed === '') return false;
  const value = Number(trimmed);
  return Number.isFinite(value) && value > 0;
}

function toWindowFormValues(
  window: FairUseWindowDto,
  unitMs: number,
): FairUseWindowFormValues {
  return {
    length: String(window.lengthMs / unitMs),
    amountEur: String(window.amountEur),
  };
}

function toWindowDto(
  values: FairUseWindowFormValues,
  unitMs: number,
): FairUseWindowDto {
  return {
    lengthMs: Math.round(Number(values.length.trim()) * unitMs),
    amountEur: Number(values.amountEur.trim()),
  };
}

export function toFairUseWindowsFormValues(
  windows: FairUseWindowsDto,
): FairUseWindowsFormValues {
  return {
    short: toWindowFormValues(windows.short, FAIR_USE_WINDOW_UNIT_MS.short),
    long: toWindowFormValues(windows.long, FAIR_USE_WINDOW_UNIT_MS.long),
  };
}

export function toFairUseWindowsDto(
  values: FairUseWindowsFormValues,
): FairUseWindowsDto {
  return {
    short: toWindowDto(values.short, FAIR_USE_WINDOW_UNIT_MS.short),
    long: toWindowDto(values.long, FAIR_USE_WINDOW_UNIT_MS.long),
  };
}

import { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';

/** A sliding window in which a user's usage may cost at most `amountEur`. */
export interface FairUseWindow {
  lengthMs: number;
  amountEur: number;
}

export interface FairUseWindows {
  short: FairUseWindow;
  long: FairUseWindow;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const DEFAULT_FAIR_USE_WINDOWS: FairUseWindows = {
  short: { lengthMs: 5 * HOUR_MS, amountEur: 8 },
  long: { lengthMs: 7 * DAY_MS, amountEur: 25 },
};

export const FAIR_USE_WINDOW_KEYS = {
  short: {
    lengthMs: PlatformConfigKey.COST_WINDOW_SHORT_LENGTH_MS,
    amountEur: PlatformConfigKey.COST_WINDOW_SHORT_AMOUNT_EUR,
  },
  long: {
    lengthMs: PlatformConfigKey.COST_WINDOW_LONG_LENGTH_MS,
    amountEur: PlatformConfigKey.COST_WINDOW_LONG_AMOUNT_EUR,
  },
} as const satisfies Record<
  keyof FairUseWindows,
  Record<keyof FairUseWindow, PlatformConfigKey>
>;

export function isValidFairUseWindowValue(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

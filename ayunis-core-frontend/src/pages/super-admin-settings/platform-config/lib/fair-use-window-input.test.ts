import { describe, expect, it } from 'vitest';
import {
  isValidFairUseWindowInput,
  toFairUseWindowsDto,
  toFairUseWindowsFormValues,
} from './fair-use-window-input';

const HOUR_MS = 3_600_000;

describe('fair-use window input', () => {
  it('sends the short window in hours and the long window in days', () => {
    expect(
      toFairUseWindowsDto({
        short: { length: '5', amountEur: '8' },
        long: { length: '7', amountEur: '25.5' },
      }),
    ).toEqual({
      short: { lengthMs: 5 * HOUR_MS, amountEur: 8 },
      long: { lengthMs: 7 * 24 * HOUR_MS, amountEur: 25.5 },
    });
  });

  it('shows stored windows in the units they are edited in', () => {
    expect(
      toFairUseWindowsFormValues({
        short: { lengthMs: 1.5 * HOUR_MS, amountEur: 8 },
        long: { lengthMs: 36 * HOUR_MS, amountEur: 25 },
      }),
    ).toEqual({
      short: { length: '1.5', amountEur: '8' },
      long: { length: '1.5', amountEur: '25' },
    });
  });

  it.each(['', ' ', '0', '-1', 'abc', 'Infinity'])(
    'refuses %p, which would disable or corrupt a window',
    (input) => {
      expect(isValidFairUseWindowInput(input)).toBe(false);
    },
  );
});

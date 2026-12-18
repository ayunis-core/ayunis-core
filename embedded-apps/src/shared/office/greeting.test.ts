import { describe, expect, it } from 'vitest';
import {
  resolveOfficeGreetingPeriod,
  selectOfficeGreeting,
  type OfficeGreetingSet,
} from '@/shared/office/greeting';

describe('Office greeting selection', () => {
  it.each([
    [0, 'night'],
    [5, 'night'],
    [6, 'earlyMorning'],
    [8, 'morningStart'],
    [10, 'lateMorning'],
    [12, 'lunchBreak'],
    [13, 'earlyAfternoon'],
    [15, 'lateAfternoon'],
    [17, 'evening'],
    [21, 'night'],
    [23, 'night'],
  ] as const)('maps hour %i to %s', (hour, period) => {
    expect(resolveOfficeGreetingPeriod(hour)).toBe(period);
  });

  it('selects a variant from the active period', () => {
    const pair = [
      { de: 'erste', en: 'first' },
      { de: 'zweite', en: 'second' },
    ];
    const greetings: OfficeGreetingSet<(typeof pair)[number]> = {
      earlyMorning: pair,
      morningStart: pair,
      lateMorning: pair,
      lunchBreak: pair,
      earlyAfternoon: pair,
      lateAfternoon: pair,
      evening: pair,
      night: pair,
    };

    expect(selectOfficeGreeting(greetings, 9, () => 0.99).en).toBe('second');
  });
});

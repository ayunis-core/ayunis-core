import { describe, expect, it } from 'vitest';
import { calendarDateOfDay } from './calendar-day';

describe('calendarDateOfDay', () => {
  it('keeps the day, month and year on the local calendar', () => {
    const date = calendarDateOfDay('2026-03-01');

    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2026, 2, 1,
    ]);
    expect(date.getHours()).toBe(0);
  });
});

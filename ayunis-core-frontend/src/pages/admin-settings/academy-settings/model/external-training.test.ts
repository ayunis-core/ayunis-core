import { describe, expect, it } from 'vitest';
import {
  confirmedInAcademyCount,
  dayOfCalendarDate,
  hasExternalTraining,
  hasParticipationConfirmation,
  selectableTrainingDays,
  todayInUtc,
} from './external-training';

const academyCompletedAt = '2026-01-15T12:00:00Z';
const externalTrainingCompletedOn = '2026-03-15';

describe('what a member holds', () => {
  it.each([
    [{ academyCompletedAt, externalTrainingCompletedOn: null }, true, false],
    [{ academyCompletedAt: null, externalTrainingCompletedOn }, false, true],
    [{ academyCompletedAt, externalTrainingCompletedOn }, true, true],
    [
      { academyCompletedAt: null, externalTrainingCompletedOn: null },
      false,
      false,
    ],
  ])(
    'for %o: participation confirmation %s, external training %s',
    (entry, confirmation, training) => {
      expect(hasParticipationConfirmation(entry)).toBe(confirmation);
      expect(hasExternalTraining(entry)).toBe(training);
    },
  );

  it('reads today as the UTC day the backend validates against', () => {
    expect(todayInUtc(new Date('2026-03-14T23:30:00Z'))).toBe('2026-03-14');
  });
});

describe('calendar picker days', () => {
  it('reads a date on the local calendar as its day', () => {
    expect(dayOfCalendarDate(new Date(2026, 2, 5))).toBe('2026-03-05');
  });

  it('offers the days the backend accepts: the last 12 months up to today', () => {
    const { earliest, latest } = selectableTrainingDays('2026-12-15');
    expect(dayOfCalendarDate(earliest)).toBe('2025-12-16');
    expect(dayOfCalendarDate(latest)).toBe('2026-12-15');
  });

  it.each([
    ['2028-02-28', '2027-03-01'],
    // 1 March 2027 is valid until 1 March 2028, so it still counts on leap day.
    ['2028-02-29', '2027-03-01'],
    ['2028-03-01', '2027-03-02'],
    // 29 February 2028 is valid until 28 February 2029, which has begun.
    ['2029-02-28', '2028-03-01'],
    ['2029-02-27', '2028-02-28'],
    ['2029-03-01', '2028-03-02'],
  ])('on %s the earliest day the backend accepts is %s', (today, expected) => {
    expect(dayOfCalendarDate(selectableTrainingDays(today).earliest)).toBe(
      expected,
    );
  });
});

describe('confirmedInAcademyCount', () => {
  const chapter = (confirmedInAcademy: boolean) => ({ confirmedInAcademy });

  it('counts the chapters the member confirmed in the Academy', () => {
    expect(
      confirmedInAcademyCount([chapter(true), chapter(false), chapter(false)]),
    ).toBe(1);
    expect(confirmedInAcademyCount([chapter(false)])).toBe(0);
  });
});

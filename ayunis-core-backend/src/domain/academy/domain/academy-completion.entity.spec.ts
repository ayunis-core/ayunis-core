import {
  ACADEMY_COMPLETION_VALIDITY_MONTHS,
  AcademyCompletion,
} from './academy-completion.entity';

describe('AcademyCompletion.expiryOf', () => {
  it.each([
    ['2026-07-31T09:15:00.000Z', '2027-07-31T09:15:00.000Z'],
    ['2026-01-31T00:00:00.000Z', '2027-01-31T00:00:00.000Z'],
    ['2026-12-01T23:59:59.000Z', '2027-12-01T23:59:59.000Z'],
  ])('shifts %s forward a year to %s', (completedAt, expected) => {
    expect(
      AcademyCompletion.expiryOf(new Date(completedAt)).toISOString(),
    ).toBe(expected);
  });

  it('clamps a leap day to the last day of the target month', () => {
    expect(
      AcademyCompletion.expiryOf(
        new Date('2028-02-29T10:00:00.000Z'),
      ).toISOString(),
    ).toBe('2029-02-28T10:00:00.000Z');
  });

  it('does not mutate the date it is given', () => {
    const completedAt = new Date('2026-07-31T09:15:00.000Z');
    AcademyCompletion.expiryOf(completedAt);
    expect(completedAt.toISOString()).toBe('2026-07-31T09:15:00.000Z');
  });

  it('is a 12-month window', () => {
    expect(ACADEMY_COMPLETION_VALIDITY_MONTHS).toBe(12);
  });
});

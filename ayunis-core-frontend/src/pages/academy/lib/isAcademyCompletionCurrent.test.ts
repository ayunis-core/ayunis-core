import { describe, expect, it } from 'vitest';
import { isAcademyCompletionCurrent } from './isAcademyCompletionCurrent';

const now = new Date('2026-12-15T10:00:00.000Z');

describe('isAcademyCompletionCurrent', () => {
  it('follows the gate when no external training is on record', () => {
    const progress = {
      academyCompletionExpiresAt: '2026-01-01T00:00:00.000Z',
      externalTrainingCompletedOn: null,
    };

    expect(isAcademyCompletionCurrent(progress, true, now)).toBe(true);
    expect(isAcademyCompletionCurrent(progress, false, now)).toBe(false);
  });

  it('is false for a lapsed completion that an external training keeps the gate open for', () => {
    expect(
      isAcademyCompletionCurrent(
        {
          academyCompletionExpiresAt: '2026-06-01T00:00:00.000Z',
          externalTrainingCompletedOn: '2026-11-20',
        },
        true,
        now,
      ),
    ).toBe(false);
  });

  it('is true for a completion still in its validity period beside an external training', () => {
    expect(
      isAcademyCompletionCurrent(
        {
          academyCompletionExpiresAt: '2027-06-01T00:00:00.000Z',
          externalTrainingCompletedOn: '2026-11-20',
        },
        true,
        now,
      ),
    ).toBe(true);
  });

  it('is false beside an external training when the academy was never completed', () => {
    expect(
      isAcademyCompletionCurrent(
        {
          academyCompletionExpiresAt: null,
          externalTrainingCompletedOn: '2026-11-20',
        },
        true,
        now,
      ),
    ).toBe(false);
  });
});

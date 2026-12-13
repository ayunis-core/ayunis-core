import { randomUUID } from 'crypto';
import { AcademyChapterConfirmation } from './academy-chapter-confirmation.entity';

describe('AcademyChapterConfirmation.isWithinValidity', () => {
  const now = new Date('2026-07-31T12:00:00.000Z');
  const confirmedAt = (iso: string) =>
    new AcademyChapterConfirmation({
      userId: randomUUID(),
      chapterId: randomUUID(),
      confirmedAt: new Date(iso),
    });

  it('counts a confirmation from today', () => {
    expect(confirmedAt(now.toISOString()).isWithinValidity(now)).toBe(true);
  });

  it('counts a confirmation one day short of the window', () => {
    expect(confirmedAt('2025-08-01T12:00:00.000Z').isWithinValidity(now)).toBe(
      true,
    );
  });

  it('drops a confirmation exactly one validity period old', () => {
    expect(confirmedAt('2025-07-31T12:00:00.000Z').isWithinValidity(now)).toBe(
      false,
    );
  });

  it('drops a confirmation older than the window', () => {
    expect(confirmedAt('2025-06-30T12:00:00.000Z').isWithinValidity(now)).toBe(
      false,
    );
  });
});

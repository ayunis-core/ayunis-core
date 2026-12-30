import { randomUUID } from 'crypto';
import { AcademyChapterConfirmation } from './academy-chapter-confirmation.entity';
import { AcademyCompletion } from './academy-completion.entity';
import { evaluateCompletion } from './completion-evaluation';

describe('evaluateCompletion', () => {
  const userId = randomUUID();
  const chapterId = randomUUID();
  const now = new Date('2026-12-15T10:00:00.000Z');

  const confirmedAt = (at: Date) =>
    new AcademyChapterConfirmation({ userId, chapterId, confirmedAt: at });

  it('does not renew the certificate from the confirmation that completed the academy in the same millisecond', () => {
    const completedAt = new Date('2026-12-15T09:58:00.000Z');

    expect(
      evaluateCompletion(
        [chapterId],
        [confirmedAt(completedAt)],
        new AcademyCompletion({ userId, completedAt }),
        now,
      ),
    ).toEqual({ completed: true, startsNewCycle: false, completedAt });
  });

  it('does not certify from a confirmation whose validity ends at this moment', () => {
    expect(
      evaluateCompletion(
        [chapterId],
        [confirmedAt(new Date('2025-12-15T10:00:00.000Z'))],
        null,
        now,
      ),
    ).toEqual({ completed: false, startsNewCycle: false, completedAt: null });
  });
});

import type { AcademyProgressResponseDto } from '@ayunis/api-client/schemas';

type CompletionDates = Pick<
  AcademyProgressResponseDto,
  'academyCompletionExpiresAt' | 'externalTrainingCompletedOn'
>;

/**
 * Whether the member's own Academy completion still counts in an org on annual
 * renewal. Without an external training the gate's answer is exactly that. With
 * one, the gate may be open because of the training alone, so the completion's
 * own expiry decides.
 */
export function isAcademyCompletionCurrent(
  progress: CompletionDates | undefined,
  allowed: boolean,
  now: Date = new Date(),
): boolean {
  if (!progress?.externalTrainingCompletedOn) return allowed;
  if (!progress.academyCompletionExpiresAt) return false;
  return (
    new Date(progress.academyCompletionExpiresAt).getTime() > now.getTime()
  );
}

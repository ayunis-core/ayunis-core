import { AcademyCompletion } from 'src/domain/academy/domain/academy-completion.entity';

export enum ExternalTrainingDayRejection {
  IN_FUTURE = 'in_future',
  OUTSIDE_VALIDITY = 'outside_validity',
}

/** Why a training that began at `completedAt` cannot be recorded at `now`, if at all. */
export function externalTrainingDayRejection(
  completedAt: Date,
  now: Date,
): ExternalTrainingDayRejection | null {
  if (completedAt.getTime() > now.getTime()) {
    return ExternalTrainingDayRejection.IN_FUTURE;
  }
  if (AcademyCompletion.expiryOf(completedAt).getTime() <= now.getTime()) {
    return ExternalTrainingDayRejection.OUTSIDE_VALIDITY;
  }
  return null;
}

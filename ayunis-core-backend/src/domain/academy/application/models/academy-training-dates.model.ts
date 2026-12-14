/** When a member completed the training in the Academy and externally; null where they did not. */
export interface AcademyTrainingDates {
  readonly academyCompletedAt: Date | null;
  readonly externalTrainingCompletedAt: Date | null;
}

/**
 * What the academy tells other modules about a member's training: the newer of
 * their own Academy completion and a recorded external training, with the
 * validity period already applied, so no consumer has to know the period or
 * that there are two records.
 */
export interface AcademyCompletionView {
  readonly completedAt: Date | null;
  readonly expiresAt: Date | null;
  /** True when `completedAt` is the external training, not the Academy completion. */
  readonly isExternal: boolean;
}

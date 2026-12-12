/** Why a location's sync waits. */
export enum SyncedLocationPauseReason {
  /** The source system throttled, or a provider (OCR, embeddings, the source system) was unavailable. */
  PROVIDER = 'provider',
  /** The organization's credits are used up; the sync goes on once credits are available again. */
  CREDITS = 'credits',
  /** The organization's trial credits are used up; the sync goes on once a subscription starts or the allowance is raised. */
  TRIAL_CREDITS = 'trial_credits',
  /** The organization has neither an active subscription nor a trial; the sync goes on once a subscription starts. */
  NO_SUBSCRIPTION = 'no_subscription',
}

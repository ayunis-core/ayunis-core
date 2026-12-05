/** Why a location's sync waits. */
export enum SyncedLocationPauseReason {
  /** The source system throttled, or a provider (OCR, embeddings, the source system) was unavailable. */
  PROVIDER = 'provider',
  /** The organization's credits are used up; the sync goes on once credits are available again. */
  CREDITS = 'credits',
}

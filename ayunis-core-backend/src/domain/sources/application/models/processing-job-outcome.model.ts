/**
 * How a source processing job ends. The failure is handed back rather than
 * thrown: the use-case boundary would wrap it, while BullMQ reads its name
 * (`UnrecoverableError` stops further attempts), the retry spacing its type,
 * and AppSignal ignores a scheduled retry by its name.
 */
export interface ProcessingJobOutcome {
  /**
   * What the job must fail with: a scheduled retry, a settled failure or a
   * `ProcessingDeferredError`. `null` when the job completes.
   */
  failure: Error | null;
}

import type { UUID } from 'crypto';
import type { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';

/** A stored file the document pipeline turns into its source's text and index. */
export interface DocumentToProcess {
  sourceId: UUID;
  orgId: UUID;
  minioPath: string;
  fileName: string;
  fileType: string;
  /**
   * Interactive for a file a user waits for in a chat: its job and its OCR
   * go ahead of background ones. Absent on jobs queued before priorities
   * existed, which are OCR'd as interactive.
   */
  priority?: OcrPriority;
  /**
   * True for directly uploaded originals, which stay in storage while their
   * source exists; absent for legacy staged files the consumer removes.
   */
  retainFile?: boolean;
  /**
   * Size the upload was verified at. The consumer refuses an object of any
   * other size, since the browser's signed URLs may outlive completion.
   */
  expectedSize?: number;
  expectedETag?: string;
  /**
   * True for meeting recordings: the transcript is kept as timed speaker
   * segments and indexed in chunks that know their time range.
   */
  keepTranscriptSegments?: boolean;
  /**
   * True when the caller backs off from provider outages itself: the
   * pipeline then hands such a failure back as a {@link ProcessingDeferredError}
   * instead of retrying or failing the source.
   */
  deferProviderOutages?: boolean;
  /**
   * True when the caller waits for credits itself: a paid call refused for
   * used-up credits is then handed back as a {@link ProcessingDeferredError}
   * instead of failing the source.
   */
  deferCreditExhaustion?: boolean;
}

/**
 * A provider outage or used-up credits stopped the pipeline; the source is
 * still PROCESSING with its saved results, for the caller to process again
 * later.
 */
export class ProcessingDeferredError extends Error {
  constructor(readonly failure: unknown) {
    super('Processing deferred', { cause: failure });
    this.name = 'ProcessingDeferredError';
  }
}

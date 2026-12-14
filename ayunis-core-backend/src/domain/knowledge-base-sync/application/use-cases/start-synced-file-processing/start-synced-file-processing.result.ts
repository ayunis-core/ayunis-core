import type { DocumentToProcess } from 'src/domain/sources/application/models/document-to-process.model';

export enum StartSyncedFileProcessingOutcome {
  /** The new version is stored as a replacement, ready for the pipeline. */
  PROCESS = 'process',
  /** The source system asks to retry later; the location is paused until then. */
  THROTTLED = 'throttled',
  /** The location is paused; nothing was read. */
  PAUSED = 'paused',
  /** The location is no longer accessible; its documents stay. */
  ACCESS_LOST = 'access_lost',
  /** The file no longer exists; it is removed with its document. */
  GONE = 'gone',
  /**
   * Reading the file showed it cannot be processed, e.g. encrypted; it is
   * skipped and its document removed.
   */
  UNPROCESSABLE = 'unprocessable',
  /** The job is outdated: file, document or version moved on, or are gone. */
  SKIPPED = 'skipped',
  /** The location's provider is switched off; nothing was done. */
  DISABLED = 'disabled',
}

export type StartSyncedFileProcessingResult =
  | {
      outcome: StartSyncedFileProcessingOutcome.PROCESS;
      document: DocumentToProcess;
    }
  | {
      outcome:
        | StartSyncedFileProcessingOutcome.THROTTLED
        | StartSyncedFileProcessingOutcome.PAUSED;
      retryAt: Date;
    }
  | {
      outcome:
        | StartSyncedFileProcessingOutcome.ACCESS_LOST
        | StartSyncedFileProcessingOutcome.GONE
        | StartSyncedFileProcessingOutcome.UNPROCESSABLE
        | StartSyncedFileProcessingOutcome.SKIPPED
        | StartSyncedFileProcessingOutcome.DISABLED;
    };

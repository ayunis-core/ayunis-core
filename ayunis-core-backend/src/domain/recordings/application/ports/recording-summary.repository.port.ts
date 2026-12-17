import type { UUID } from 'crypto';
import type { RecordingSummaryFailure } from 'src/domain/recordings/domain/recording-summary-failure.enum';
import type {
  CopiedRecordingTemplate,
  RecordingSummary,
} from 'src/domain/recordings/domain/recording-summary.entity';

export interface GeneratedRecordingSummary {
  content: string;
  /** The meeting's title the model gave with the summary, if usable. */
  title: string | null;
  modelId: UUID;
  modelName: string;
  generatedAt: Date;
}

/**
 * A run of a set of minutes. Jobs queued before a recording could have
 * several sets carry only the run id, which no other set shares.
 */
export interface RecordingSummaryRun {
  summaryId?: UUID;
  runId: UUID;
}

/**
 * Every write is conditional on the set of minutes, its run and its state, so
 * a run that was superseded, finished or deleted with its recording writes
 * nothing.
 */
export abstract class RecordingSummaryRepository {
  /**
   * The recording's set of minutes with this id; with `lock`, locked until
   * the ambient transaction ends.
   */
  abstract findOfRecording(
    recordingId: UUID,
    summaryId: UUID,
    options?: { lock?: boolean },
  ): Promise<RecordingSummary | null>;
  /** The recording's sets of minutes, the one created with it first, then in creation order. */
  abstract findByRecordingId(recordingId: UUID): Promise<RecordingSummary[]>;
  /**
   * The sets of minutes of the given recordings that have any, by recording
   * id and ordered like `findByRecordingId`, without their content.
   */
  abstract findByRecordingIds(
    recordingIds: UUID[],
  ): Promise<Map<UUID, RecordingSummary[]>>;
  /**
   * Queues the first run of the minutes requested with the audio the
   * recording just got, from the copied template or, for null, the built-in
   * one, within the ambient transaction; the run waits for the transcript.
   */
  abstract createPending(
    recordingId: UUID,
    runId: UUID,
    triggeredByUserId: UUID,
    template: CopiedRecordingTemplate | null,
  ): Promise<void>;
  /**
   * Queues the first run of minutes added to a recording after its transcript
   * is ready, from the copied template or, for null, the built-in one, within
   * the ambient transaction. Null when the recording has minutes from that
   * template already.
   */
  abstract createAdded(
    recordingId: UUID,
    runId: UUID,
    triggeredByUserId: UUID,
    template: CopiedRecordingTemplate | null,
  ): Promise<RecordingSummary | null>;
  abstract delete(summaryId: UUID): Promise<void>;
  /** The queued runs of the recording whose audio is the given source. */
  abstract findPendingForAudio(
    audioSourceId: UUID,
  ): Promise<RecordingSummary[]>;
  /** Queues a new run of failed minutes; null when they have not failed. */
  abstract restartFailed(
    summaryId: UUID,
    runId: UUID,
    triggeredByUserId: UUID,
  ): Promise<RecordingSummary | null>;
  /**
   * Marks the run as running for its job. Null when it is no longer the
   * current run of its minutes or has already finished.
   */
  abstract claim(run: RecordingSummaryRun): Promise<RecordingSummary | null>;
  /** Stores what the running run generated, except its title. */
  abstract saveContent(
    run: RecordingSummaryRun,
    generated: GeneratedRecordingSummary,
  ): Promise<boolean>;
  /** Replaces the content of generated minutes; false when they are not ready. */
  abstract replaceContent(summaryId: UUID, content: string): Promise<boolean>;
  /** Completes a running run whose content is stored. */
  abstract markReady(run: RecordingSummaryRun): Promise<boolean>;
  /** Fails a queued or running run. */
  abstract markFailed(
    run: RecordingSummaryRun,
    failure: RecordingSummaryFailure,
  ): Promise<boolean>;
}

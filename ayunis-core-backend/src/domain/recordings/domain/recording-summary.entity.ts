import type { UUID } from 'crypto';
import type { RecordingSummaryFailure } from './recording-summary-failure.enum';
import { RecordingSummaryStatus } from './recording-summary-status.enum';

/**
 * The template minutes were requested with, copied when they were requested,
 * so editing or deleting the template changes neither their label nor what a
 * later run generates.
 */
export interface CopiedRecordingTemplate {
  /** Null once the template is deleted. */
  templateId: UUID | null;
  name: string;
  instructions: string;
}

export interface RecordingSummaryParams {
  id: UUID;
  recordingId: UUID;
  /** Null for minutes from the built-in template. */
  template: CopiedRecordingTemplate | null;
  createdWithRecording: boolean;
  runId: UUID;
  status: RecordingSummaryStatus;
  triggeredByUserId: UUID | null;
  content?: string | null;
  modelId?: UUID | null;
  modelName?: string | null;
  generatedAt?: Date | null;
  failure?: RecordingSummaryFailure | null;
  createdAt: Date;
}

/**
 * One set of minutes ("Protokoll") of a recording's transcript, generated in
 * the background from a template; a recording may have several. Each run is
 * identified by `runId`: the automatic run after transcription and every
 * "Try again" start a new one, and only the current run may write its result.
 */
export class RecordingSummary {
  readonly id: UUID;
  readonly recordingId: UUID;
  /**
   * Null for minutes from the built-in template. A recording has at most one
   * set per template, the built-in one included.
   */
  readonly template: CopiedRecordingTemplate | null;
  /**
   * Requested with the recording's audio. Only this set suggests speaker
   * names and names the recording; a recording has at most one.
   */
  readonly createdWithRecording: boolean;
  readonly runId: UUID;
  readonly status: RecordingSummaryStatus;
  /**
   * Who the run is billed to: the uploader for the automatic run, whoever
   * asked to try again otherwise; null once that user is deleted.
   */
  readonly triggeredByUserId: UUID | null;
  /** Markdown; kept once generated, also when indexing it failed. */
  readonly content: string | null;
  /** The catalogue model that generated it; null once that model is deleted. */
  readonly modelId: UUID | null;
  readonly modelName: string | null;
  readonly generatedAt: Date | null;
  /** Only for a failed summary. */
  readonly failure: RecordingSummaryFailure | null;
  readonly createdAt: Date;

  constructor(params: RecordingSummaryParams) {
    this.id = params.id;
    this.recordingId = params.recordingId;
    this.template = params.template;
    this.createdWithRecording = params.createdWithRecording;
    this.runId = params.runId;
    this.status = params.status;
    this.triggeredByUserId = params.triggeredByUserId;
    this.content = params.content ?? null;
    this.modelId = params.modelId ?? null;
    this.modelName = params.modelName ?? null;
    this.generatedAt = params.generatedAt ?? null;
    this.failure = params.failure ?? null;
    this.createdAt = params.createdAt;
  }

  get builtInTemplate(): boolean {
    return this.template === null;
  }

  get isInProgress(): boolean {
    return (
      this.status === RecordingSummaryStatus.PENDING ||
      this.status === RecordingSummaryStatus.RUNNING
    );
  }

  /**
   * Finished minutes without content count as not generated. Not for minutes
   * listed with `findByRecordingIds`, which are loaded without their content.
   */
  isGenerated(): this is this & { readonly content: string } {
    return this.status === RecordingSummaryStatus.READY && !!this.content;
  }

  /** Whether this is the run under way, the only one that may write its result. */
  isCurrentRun(runId: UUID): boolean {
    return (
      this.runId === runId && this.status === RecordingSummaryStatus.RUNNING
    );
  }
}

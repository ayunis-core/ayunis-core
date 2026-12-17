import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum RecordingErrorCode {
  RECORDING_NOT_FOUND = 'RECORDING_NOT_FOUND',
  OWNER_CHANGE_NOT_ALLOWED = 'RECORDING_OWNER_CHANGE_NOT_ALLOWED',
  AUDIO_ALREADY_UPLOADED = 'RECORDING_AUDIO_ALREADY_UPLOADED',
  SPEAKER_NOT_FOUND = 'RECORDING_SPEAKER_NOT_FOUND',
  SUMMARY_NOT_FOUND = 'RECORDING_SUMMARY_NOT_FOUND',
  SUMMARY_NOT_RETRYABLE = 'RECORDING_SUMMARY_NOT_RETRYABLE',
  SUMMARY_NOT_EDITABLE = 'RECORDING_SUMMARY_NOT_EDITABLE',
  SUMMARY_ALREADY_EXISTS = 'RECORDING_SUMMARY_ALREADY_EXISTS',
  TRANSCRIPT_NOT_READY = 'RECORDING_TRANSCRIPT_NOT_READY',
  TRANSCRIPT_TOO_LONG = 'RECORDING_TRANSCRIPT_TOO_LONG',
  TRANSCRIPT_EMPTY = 'RECORDING_TRANSCRIPT_EMPTY',
  SUMMARY_GENERATION_FAILED = 'RECORDING_SUMMARY_GENERATION_FAILED',
  UNEXPECTED_RECORDING_ERROR = 'UNEXPECTED_RECORDING_ERROR',
}

export abstract class RecordingError extends ApplicationError {
  constructor(
    message: string,
    code: RecordingErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class RecordingNotFoundError extends RecordingError {
  constructor(recordingId: string) {
    super(
      `Recording with ID '${recordingId}' not found`,
      RecordingErrorCode.RECORDING_NOT_FOUND,
      404,
      { recordingId },
    );
  }
}

export class RecordingOwnerChangeNotAllowedError extends RecordingError {
  constructor(recordingId: string) {
    super(
      'Workspace recordings cannot change owner',
      RecordingErrorCode.OWNER_CHANGE_NOT_ALLOWED,
      400,
      { recordingId },
    );
  }
}

/** A recording keeps one audio file; another is uploaded to a new recording. */
export class RecordingAudioAlreadyUploadedError extends RecordingError {
  constructor(recordingId: string) {
    super(
      'The recording already has its audio',
      RecordingErrorCode.AUDIO_ALREADY_UPLOADED,
      409,
      { recordingId },
    );
  }
}

/** No speaker of the recording's transcript has the label. */
export class RecordingSpeakerNotFoundError extends RecordingError {
  constructor(recordingId: string) {
    super(
      'The recording has no speaker with this label',
      RecordingErrorCode.SPEAKER_NOT_FOUND,
      404,
      { recordingId },
    );
  }
}

/** The recording has no such summary, or it is not generated (yet). */
export class RecordingSummaryNotFoundError extends RecordingError {
  constructor(summaryId: string) {
    super(
      'The recording has no such generated summary',
      RecordingErrorCode.SUMMARY_NOT_FOUND,
      404,
      { summaryId },
    );
  }
}

/** Only a failed summary is tried again; a generated one is not replaced. */
export class RecordingSummaryNotRetryableError extends RecordingError {
  constructor(summaryId: string) {
    super(
      'Only a failed summary can be tried again',
      RecordingErrorCode.SUMMARY_NOT_RETRYABLE,
      409,
      { summaryId },
    );
  }
}

/** Only a generated summary can be edited, not one being written or failed. */
export class RecordingSummaryNotEditableError extends RecordingError {
  constructor(summaryId: string) {
    super(
      'Only a generated summary can be edited',
      RecordingErrorCode.SUMMARY_NOT_EDITABLE,
      409,
      { summaryId },
    );
  }
}

/** A recording has at most one set of minutes per template. */
export class RecordingSummaryAlreadyExistsError extends RecordingError {
  constructor(recordingId: string) {
    super(
      'The recording already has minutes from this template',
      RecordingErrorCode.SUMMARY_ALREADY_EXISTS,
      409,
      { recordingId },
    );
  }
}

/** Minutes are added only once the transcript is ready. */
export class RecordingTranscriptNotReadyError extends RecordingError {
  constructor(recordingId: string) {
    super(
      'The recording has no transcript yet',
      RecordingErrorCode.TRANSCRIPT_NOT_READY,
      409,
      { recordingId },
    );
  }
}

/** The transcript does not fit into the summary model's context window. */
export class RecordingTranscriptTooLongError extends RecordingError {
  constructor(metadata: { transcriptTokens: number; contextWindow: number }) {
    super(
      'The transcript is too long for the summary model',
      RecordingErrorCode.TRANSCRIPT_TOO_LONG,
      422,
      metadata,
    );
  }
}

export class RecordingTranscriptEmptyError extends RecordingError {
  constructor(recordingId: string) {
    super(
      'The transcript has no speech to summarize',
      RecordingErrorCode.TRANSCRIPT_EMPTY,
      422,
      { recordingId },
    );
  }
}

/**
 * The model answered without a usable summary. A 4xx, so the summary queue
 * settles the run at once: the call is already made and a retry would pay
 * for it again.
 */
export class RecordingSummaryGenerationFailedError extends RecordingError {
  constructor(reason: string) {
    super(
      `The summary could not be generated: ${reason}`,
      RecordingErrorCode.SUMMARY_GENERATION_FAILED,
      422,
      { reason },
    );
  }
}

export class UnexpectedRecordingError extends RecordingError {
  constructor(cause: Error) {
    super(
      'Unexpected error occurred',
      RecordingErrorCode.UNEXPECTED_RECORDING_ERROR,
      500,
    );
    this.cause = cause;
  }
}

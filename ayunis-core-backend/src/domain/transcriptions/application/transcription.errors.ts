import type { ErrorMetadata } from 'src/common/errors/base.error';
import {
  TranscriptionError,
  TranscriptionErrorCode,
} from 'src/domain/transcriptions/domain/transcription.errors';

export class TranscriptionFailedError extends TranscriptionError {
  constructor(
    message: string = 'Transcription failed',
    metadata?: ErrorMetadata,
  ) {
    super(message, TranscriptionErrorCode.TRANSCRIPTION_FAILED, 500, metadata);
  }
}

/**
 * The recording cannot be transcribed in one request: it exceeds the duration
 * cap, or the provider refused it as too large. Deterministic, so the job is
 * not retried; the user is asked to cut the recording.
 */
export class RecordingTooLongError extends TranscriptionError {
  constructor(message: string, metadata?: ErrorMetadata) {
    super(message, TranscriptionErrorCode.RECORDING_TOO_LONG, 422, metadata);
  }
}

export class UnexpectedTranscriptionError extends TranscriptionFailedError {
  constructor(error: Error) {
    super('Unexpected error processing the recording', { error });
  }
}

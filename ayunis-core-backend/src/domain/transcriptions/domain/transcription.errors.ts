import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

/**
 * Error codes specific to the Transcriptions domain
 */
export enum TranscriptionErrorCode {
  TRANSCRIPTION_FAILED = 'TRANSCRIPTION_FAILED',
  INVALID_AUDIO_FILE = 'INVALID_AUDIO_FILE',
  RECORDING_TOO_LONG = 'RECORDING_TOO_LONG',
}

/**
 * Base transcription error that all transcription-specific errors should extend
 */
export abstract class TranscriptionError extends ApplicationError {
  constructor(
    message: string,
    code: TranscriptionErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class InvalidAudioFileError extends TranscriptionError {
  constructor(
    message: string = 'Invalid audio file',
    metadata?: ErrorMetadata,
  ) {
    super(message, TranscriptionErrorCode.INVALID_AUDIO_FILE, 400, metadata);
  }
}

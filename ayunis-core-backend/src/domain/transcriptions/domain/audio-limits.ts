import { InvalidAudioFileError } from 'src/domain/transcriptions/domain/transcription.errors';

export const MAX_AUDIO_FILE_SIZE_BYTES = 25 * 1024 * 1024;

const ACCEPTED_MIME_TYPES = [
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/x-m4a',
];

export function assertAcceptedAudio(
  sizeBytes: number,
  mimeType: string,
  maxBytes: number = MAX_AUDIO_FILE_SIZE_BYTES,
): void {
  if (sizeBytes === 0) throw new InvalidAudioFileError('Empty audio file');
  if (sizeBytes > maxBytes) {
    throw new InvalidAudioFileError(
      `Audio file size exceeds maximum allowed size of ${Math.floor(maxBytes / (1024 * 1024))} MB`,
    );
  }
  if (!ACCEPTED_MIME_TYPES.includes(mimeType)) {
    throw new InvalidAudioFileError(`Unsupported audio format: ${mimeType}`);
  }
}

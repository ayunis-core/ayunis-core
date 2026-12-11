import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { RecordingTranscript } from 'src/domain/transcriptions/domain/recording-transcript';

/** A segment on local disk, uploaded from there instead of from memory. */
export interface AudioFileRef {
  path: string;
  size: number;
}

/** What a provider call is billed as. */
export interface TranscriptionUsage {
  provider: ModelProvider;
  modelName: string;
  /** The audio seconds the provider reported; `null` when it reported none. */
  seconds: number | null;
}

export interface SegmentTranscription {
  transcript: RecordingTranscript;
  usage: TranscriptionUsage;
}

export abstract class TranscriptionPort {
  abstract transcribeSegment(
    file: Buffer | AudioFileRef,
    fileName: string,
    mimeType: string,
    language?: string,
  ): Promise<SegmentTranscription>;

  abstract transcribe(
    file: Buffer,
    fileName: string,
    mimeType: string,
    language?: string,
  ): Promise<string>;
}

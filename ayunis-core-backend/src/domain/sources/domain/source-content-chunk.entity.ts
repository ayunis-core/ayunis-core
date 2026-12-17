import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { speakerNumbersIn } from 'src/domain/transcriptions/domain/transcript-turns';
import {
  TRANSCRIPT_SUMMARY_CHUNK_KIND,
  type TranscriptChunkPosition,
} from './transcript-chunk-position';

export class TextSourceContentChunk {
  id: UUID;
  content: string;
  meta: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;

  constructor(params: {
    id?: UUID;
    content: string;
    meta: Record<string, unknown>;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.content = params.content;
    this.meta = params.meta;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  /** Where the chunk lies, for a chunk of a transcript's source. */
  transcriptPosition(): TranscriptChunkPosition {
    const { meta } = this;
    if (meta.kind === TRANSCRIPT_SUMMARY_CHUNK_KIND) {
      return {
        kind: TRANSCRIPT_SUMMARY_CHUNK_KIND,
        summaryId:
          typeof meta.summaryId === 'string' ? (meta.summaryId as UUID) : null,
      };
    }
    return {
      kind: 'transcript',
      start: typeof meta.start === 'number' ? meta.start : 0,
      end: typeof meta.end === 'number' ? meta.end : 0,
      speakerNumbers: speakerNumbersIn(this.content),
    };
  }
}

import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SourceTranscriptRepository } from 'src/domain/sources/application/ports/source-transcript.repository.port';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { chunkIdsOfTurns } from 'src/domain/sources/application/util/transcript-chunks.util';
import {
  toTranscriptTurns,
  type TranscriptTurn,
} from 'src/domain/transcriptions/domain/transcript-turns';
import { GetSourceTranscriptTurnsQuery } from './get-source-transcript-turns.query';

export interface TranscriptTurnInChunk {
  turn: TranscriptTurn;
  /** The transcript chunk containing the turn, which cites it. */
  chunkId: UUID | null;
}

/**
 * The speaker turns of a recording's transcript in transcript order, each
 * with the chunk that contains it; empty until it is transcribed. Performs no
 * authorization: callers check access first.
 */
@Injectable()
export class GetSourceTranscriptTurnsUseCase {
  private readonly logger = new Logger(GetSourceTranscriptTurnsUseCase.name);

  constructor(private readonly transcripts: SourceTranscriptRepository) {}

  @HandleUnexpectedErrors(UnexpectedSourceError)
  async execute(
    query: GetSourceTranscriptTurnsQuery,
  ): Promise<TranscriptTurnInChunk[]> {
    this.logger.log({ sourceId: query.sourceId }, 'Reading transcript turns');
    const [segments, chunks] = await Promise.all([
      this.transcripts.findBySourceId(query.sourceId),
      this.transcripts.findTranscriptChunks(query.sourceId),
    ]);
    const turns = toTranscriptTurns(segments);
    const chunkIds = chunkIdsOfTurns(turns, chunks);
    return turns.map((turn, index) => ({ turn, chunkId: chunkIds[index] }));
  }
}

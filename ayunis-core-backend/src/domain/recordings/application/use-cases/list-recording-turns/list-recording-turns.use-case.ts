import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { NameFilter } from 'src/domain/recordings/application/models/name-filter.model';
import type {
  RecordingTurn,
  RecordingTurns,
} from 'src/domain/recordings/application/models/recording-search.model';
import {
  recordingSpeakers,
  speakerName,
} from 'src/domain/recordings/application/models/recording-speaker.model';
import { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository.port';
import { UnexpectedRecordingError } from 'src/domain/recordings/application/recordings.errors';
import { SearchableRecordingsService } from 'src/domain/recordings/application/services/searchable-recordings.service';
import { GetSourceTranscriptTurnsQuery } from 'src/domain/sources/application/use-cases/get-source-transcript-turns/get-source-transcript-turns.query';
import { GetSourceTranscriptTurnsUseCase } from 'src/domain/sources/application/use-cases/get-source-transcript-turns/get-source-transcript-turns.use-case';
import { ListRecordingTurnsQuery } from './list-recording-turns.query';

/**
 * The turns of one recording `SearchRecordingsUseCase` searches, in time
 * order, with their speakers named as now, optionally only a speaker's
 * (matched like `ListSearchableRecordingsUseCase` does). Null when the
 * recording is unknown, not readable in the chat or its transcript is not
 * indexed, so these cannot be told apart.
 */
@Injectable()
export class ListRecordingTurnsUseCase {
  private readonly logger = new Logger(ListRecordingTurnsUseCase.name);

  constructor(
    private readonly searchable: SearchableRecordingsService,
    private readonly getTurns: GetSourceTranscriptTurnsUseCase,
    private readonly speakerNames: RecordingSpeakerNameRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(
    query: ListRecordingTurnsQuery,
  ): Promise<RecordingTurns | null> {
    const { workspaceId, recordingId, filter } = query;
    this.logger.log(
      {
        workspaceId,
        recordingId,
        bySpeaker: filter.speaker !== undefined,
        fromSeconds: filter.fromSeconds,
      },
      'Listing recording turns',
    );
    const recording = (
      await this.searchable.find(workspaceId, {
        uploaded: {},
        recordingIds: [recordingId],
      })
    ).at(0);
    if (!recording) return null;
    const [inChunks, names] = await Promise.all([
      this.getTurns.execute(
        new GetSourceTranscriptTurnsQuery(recording.audioSourceId),
      ),
      this.speakerNames.findByRecordingId(recording.id),
    ]);
    const speakers = recordingSpeakers(
      inChunks.map(({ turn }) => turn),
      names,
    );
    const turns: RecordingTurn[] = inChunks.map(({ turn, chunkId }) => ({
      start: turn.start,
      end: turn.end,
      speaker:
        turn.speakerNumber === undefined
          ? null
          : speakerName(turn.speakerNumber, speakers),
      text: turn.text,
      chunkId,
    }));
    const { id, name, uploadedAt } = recording;
    return {
      recording: { id, name, uploadedAt },
      turns: selectTurns(turns, filter),
    };
  }
}

function selectTurns(
  turns: RecordingTurn[],
  filter: ListRecordingTurnsQuery['filter'],
): RecordingTurn[] {
  const speaker =
    filter.speaker === undefined ? null : new NameFilter(filter.speaker);
  const from = filter.fromSeconds ?? 0;
  // Overlapping speech can list a turn before one that started earlier; time
  // order lets fromSeconds continue a listing without gaps.
  return [...turns]
    .sort((a, b) => a.start - b.start)
    .filter(
      (turn) =>
        turn.start >= from &&
        (!speaker || (turn.speaker !== null && speaker.matches(turn.speaker))),
    );
}

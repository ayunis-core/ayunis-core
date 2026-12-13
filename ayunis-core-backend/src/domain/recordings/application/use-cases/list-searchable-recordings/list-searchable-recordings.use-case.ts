import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { NameFilter } from 'src/domain/recordings/application/models/name-filter.model';
import type {
  RecordingList,
  SearchableRecording,
} from 'src/domain/recordings/application/models/recording-search.model';
import {
  speakerName,
  type SpeakerName,
} from 'src/domain/recordings/application/models/recording-speaker.model';
import { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository.port';
import { UnexpectedRecordingError } from 'src/domain/recordings/application/recordings.errors';
import { RecordingSpeakersService } from 'src/domain/recordings/application/services/recording-speakers.service';
import { SearchableRecordingsService } from 'src/domain/recordings/application/services/searchable-recordings.service';
import { ListSearchableRecordingsQuery } from './list-searchable-recordings.query';

const TRANSCRIPTS_READ_AT_ONCE = 10;

/**
 * Lists the recordings `SearchRecordingsUseCase` searches, newest first,
 * found by their name, a speaker and their upload time. Speakers are matched
 * by their name as named now, an unnamed one as "Speaker N".
 */
@Injectable()
export class ListSearchableRecordingsUseCase {
  private readonly logger = new Logger(ListSearchableRecordingsUseCase.name);

  constructor(
    private readonly searchable: SearchableRecordingsService,
    private readonly speakerNames: RecordingSpeakerNameRepository,
    private readonly speakers: RecordingSpeakersService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(query: ListSearchableRecordingsQuery): Promise<RecordingList> {
    const { workspaceId, filter, limit } = query;
    this.logger.log(
      {
        workspaceId,
        uploaded: filter.uploaded,
        byName: filter.name !== undefined,
        bySpeaker: filter.speaker !== undefined,
      },
      'Listing recordings',
    );
    const recordingName =
      filter.name === undefined ? null : new NameFilter(filter.name);
    const candidates = (
      await this.searchable.find(workspaceId, { uploaded: filter.uploaded })
    )
      .filter(({ name }) => !recordingName || recordingName.matches(name))
      .sort(newestFirst);
    const found =
      filter.speaker === undefined
        ? candidates.slice(0, limit + 1)
        : await this.withSpeaker(
            candidates,
            new NameFilter(filter.speaker),
            limit + 1,
          );
    return {
      recordings: found
        .slice(0, limit)
        .map(({ id, name, uploadedAt }) => ({ id, name, uploadedAt })),
      more: found.length > limit,
    };
  }

  /** The first `count` recordings with a matching speaker, in order. */
  private async withSpeaker(
    recordings: SearchableRecording[],
    speaker: NameFilter,
    count: number,
  ): Promise<SearchableRecording[]> {
    const names = await this.speakerNames.findByRecordingIds(
      recordings.map(({ id }) => id),
    );
    const found: SearchableRecording[] = [];
    for (
      let start = 0;
      start < recordings.length && found.length < count;
      start += TRANSCRIPTS_READ_AT_ONCE
    ) {
      const batch = recordings.slice(start, start + TRANSCRIPTS_READ_AT_ONCE);
      const matches = await Promise.all(
        batch.map((recording) =>
          this.hasSpeaker(
            recording,
            speaker,
            names.get(recording.id) ?? new Map<string, SpeakerName>(),
          ),
        ),
      );
      found.push(...batch.filter((_, index) => matches[index]));
    }
    return found.slice(0, count);
  }

  /** Reads the transcript only when an unnamed speaker may match. */
  private async hasSpeaker(
    recording: SearchableRecording,
    speaker: NameFilter,
    names: Map<string, SpeakerName>,
  ): Promise<boolean> {
    if ([...names.values()].some(({ name }) => speaker.matches(name)))
      return true;
    if (!speaker.mayMatchUnnamedSpeaker()) return false;
    const speakers = await this.speakers.speakersOfAudio(
      recording.audioSourceId,
      names,
    );
    return speakers.some(
      ({ number, name }) =>
        name === null && speaker.matches(speakerName(number, speakers)),
    );
  }
}

function newestFirst(a: SearchableRecording, b: SearchableRecording): number {
  return (
    b.uploadedAt.getTime() - a.uploadedAt.getTime() || b.id.localeCompare(a.id)
  );
}

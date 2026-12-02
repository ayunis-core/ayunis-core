import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import {
  recordingSpeakers,
  type RecordingSpeaker,
} from 'src/domain/recordings/application/models/recording-speaker';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository';
import { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository';
import { GetSourceTranscriptSegmentsQuery } from 'src/domain/sources/application/use-cases/get-source-transcript-segments/get-source-transcript-segments.query';
import { GetSourceTranscriptSegmentsUseCase } from 'src/domain/sources/application/use-cases/get-source-transcript-segments/get-source-transcript-segments.use-case';
import {
  toTranscriptTurns,
  type TranscriptTurn,
} from 'src/domain/transcriptions/domain/transcript-turns';

export interface RecordingTranscript {
  turns: TranscriptTurn[];
  speakers: RecordingSpeaker[];
}

/**
 * A recording's transcript turns and its speakers with their names; empty
 * until it is transcribed. Performs no authorization: callers check access
 * first.
 */
@Injectable()
export class RecordingSpeakersService {
  constructor(
    private readonly recordings: RecordingRepository,
    private readonly names: RecordingSpeakerNameRepository,
    private readonly getSegments: GetSourceTranscriptSegmentsUseCase,
  ) {}

  async transcriptOf(recordingId: UUID): Promise<RecordingTranscript> {
    const audio = (await this.recordings.findAudio([recordingId])).get(
      recordingId,
    );
    if (!audio) return { turns: [], speakers: [] };
    const segments = await this.getSegments.execute(
      new GetSourceTranscriptSegmentsQuery(audio.sourceId),
    );
    const turns = toTranscriptTurns(segments);
    if (!turns.some((turn) => turn.speakerId !== undefined)) {
      return { turns, speakers: [] };
    }
    const names = await this.names.findByRecordingId(recordingId);
    return { turns, speakers: recordingSpeakers(turns, names) };
  }

  async speakersOf(recordingId: UUID): Promise<RecordingSpeaker[]> {
    return (await this.transcriptOf(recordingId)).speakers;
  }
}

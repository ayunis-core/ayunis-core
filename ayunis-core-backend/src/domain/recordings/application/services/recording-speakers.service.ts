import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import {
  recordingSpeakers,
  type RecordingSpeaker,
  type SpeakerName,
} from 'src/domain/recordings/application/models/recording-speaker.model';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository.port';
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
    const turns = await this.turnsOf(recordingId);
    if (!turns.some((turn) => turn.speakerId !== undefined)) {
      return { turns, speakers: [] };
    }
    const names = await this.names.findByRecordingId(recordingId);
    return { turns, speakers: recordingSpeakers(turns, names) };
  }

  async speakersOf(recordingId: UUID): Promise<RecordingSpeaker[]> {
    return (await this.transcriptOf(recordingId)).speakers;
  }

  /**
   * Enough speakers to resolve names in the recording's text. While no
   * speaker is named, that is none, and the transcript is not read.
   */
  async namedSpeakersOf(recordingId: UUID): Promise<RecordingSpeaker[]> {
    const names = await this.names.findByRecordingId(recordingId);
    if (names.size === 0) return [];
    return recordingSpeakers(await this.turnsOf(recordingId), names);
  }

  /** The speakers of a recording's audio, named by the names given. */
  async speakersOfAudio(
    audioSourceId: UUID,
    names: Map<string, SpeakerName>,
  ): Promise<RecordingSpeaker[]> {
    return recordingSpeakers(await this.turnsOfAudio(audioSourceId), names);
  }

  private async turnsOf(recordingId: UUID): Promise<TranscriptTurn[]> {
    const audio = (await this.recordings.findAudio([recordingId])).get(
      recordingId,
    );
    return audio ? this.turnsOfAudio(audio.sourceId) : [];
  }

  private async turnsOfAudio(audioSourceId: UUID): Promise<TranscriptTurn[]> {
    const segments = await this.getSegments.execute(
      new GetSourceTranscriptSegmentsQuery(audioSourceId),
    );
    return toTranscriptTurns(segments);
  }
}

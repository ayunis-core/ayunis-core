import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository.port';
import {
  RecordingNotFoundError,
  RecordingSpeakerNotFoundError,
  UnexpectedRecordingError,
} from 'src/domain/recordings/application/recordings.errors';
import { RecordingAccessService } from 'src/domain/recordings/application/services/recording-access.service';
import { RecordingSpeakersService } from 'src/domain/recordings/application/services/recording-speakers.service';
import {
  renamedSpeaker,
  type RecordingSpeaker,
} from 'src/domain/recordings/domain/recording-speaker';
import { RenameRecordingSpeakerCommand } from './rename-recording-speaker.command';

/** Names one speaker of a recording, or clears its name; returns all speakers. */
@Injectable()
export class RenameRecordingSpeakerUseCase {
  private readonly logger = new Logger(RenameRecordingSpeakerUseCase.name);

  constructor(
    private readonly recordings: RecordingRepository,
    private readonly names: RecordingSpeakerNameRepository,
    private readonly access: RecordingAccessService,
    private readonly speakers: RecordingSpeakersService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  @Transactional()
  async execute(
    command: RenameRecordingSpeakerCommand,
  ): Promise<RecordingSpeaker[]> {
    const { recordingId, label, name } = command;
    this.logger.log({ recordingId }, 'Renaming recording speaker');
    // The lock keeps a concurrent owner change or deletion from interleaving.
    const recording = await this.recordings.findById(recordingId, {
      lock: true,
    });
    if (!recording) throw new RecordingNotFoundError(recordingId);
    await this.access.requireWrite(recording);
    const speakers = await this.speakers.speakersOf(recording.id);
    const speaker = speakers.find((candidate) => candidate.label === label);
    if (!speaker) throw new RecordingSpeakerNotFoundError(recording.id);
    if (name === null) await this.names.clearName(recording.id, label);
    else await this.names.setName(recording.id, label, name);
    return speakers.map((candidate) =>
      candidate === speaker ? renamedSpeaker(speaker, name) : candidate,
    );
  }
}

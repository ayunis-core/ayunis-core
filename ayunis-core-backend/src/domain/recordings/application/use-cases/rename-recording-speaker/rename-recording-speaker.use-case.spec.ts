jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (_target: unknown, _propertyName: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

import { randomUUID } from 'crypto';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import type { SpeakerName } from 'src/domain/recordings/application/models/recording-speaker.model';
import {
  RecordingNotFoundError,
  RecordingSpeakerNotFoundError,
} from 'src/domain/recordings/application/recordings.errors';
import { RecordingSpeakersService } from 'src/domain/recordings/application/services/recording-speakers.service';
import { TeamRecording } from 'src/domain/recordings/domain/team-recording.entity';
import type { TranscriptSegment } from 'src/domain/transcriptions/domain/recording-transcript';
import { RenameRecordingSpeakerCommand } from './rename-recording-speaker.command';
import { RenameRecordingSpeakerUseCase } from './rename-recording-speaker.use-case';

describe(RenameRecordingSpeakerUseCase.name, () => {
  const recording = new TeamRecording({
    name: 'Bauausschuss',
    orgId: randomUUID(),
    teamId: randomUUID(),
    createdByUserId: randomUUID(),
  });
  const segments: TranscriptSegment[] = [
    { speakerId: 'speaker_1', start: 0, end: 1, text: 'Willkommen.' },
    { speakerId: 'speaker_0', start: 1, end: 2, text: 'Danke.' },
    // Only silence: the label never speaks, so it is no speaker.
    { speakerId: 'speaker_2', start: 2, end: 3, text: '  ' },
    { start: 3, end: 4, text: 'Unbekannt.' },
  ];

  function setup({
    access = () => Promise.resolve(),
    names = new Map<string, SpeakerName>(),
  }: {
    access?: () => Promise<void>;
    names?: Map<string, SpeakerName>;
  } = {}) {
    const stored = new Map(names);
    const recordings = {
      findById: () => Promise.resolve(recording),
      findAudio: () =>
        Promise.resolve(new Map([[recording.id, { sourceId: randomUUID() }]])),
    };
    const nameRepository = {
      findByRecordingId: () => Promise.resolve(new Map(stored)),
      findByRecordingIds: () => Promise.reject(new Error('not used')),
      setName: (_recordingId: string, label: string, name: string) => {
        stored.set(label, { name, suggested: false });
        return Promise.resolve();
      },
      suggestNames: () => Promise.reject(new Error('not used')),
      clearName: (_recordingId: string, label: string) => {
        stored.delete(label);
        return Promise.resolve();
      },
    };
    const speakers = new RecordingSpeakersService(
      recordings as never,
      nameRepository,
      { execute: () => Promise.resolve(segments) } as never,
    );
    const useCase = new RenameRecordingSpeakerUseCase(
      recordings as never,
      nameRepository,
      { requireWrite: access } as never,
      speakers,
    );
    return { useCase, stored };
  }

  it('names the speaker and returns every speaker by number with its name', async () => {
    const { useCase, stored } = setup({
      names: new Map([
        ['speaker_1', { name: 'Anna Schmidt', suggested: true }],
      ]),
    });

    const speakers = await useCase.execute(
      new RenameRecordingSpeakerCommand(recording.id, 'speaker_0', 'Daniel'),
    );

    expect(speakers).toEqual([
      { number: 1, label: 'speaker_1', name: 'Anna Schmidt', suggested: true },
      { number: 2, label: 'speaker_0', name: 'Daniel', suggested: false },
    ]);
    expect(stored.get('speaker_0')).toEqual({
      name: 'Daniel',
      suggested: false,
    });
  });

  it("makes a suggested name a person's name when it is saved unchanged", async () => {
    const { useCase, stored } = setup({
      names: new Map([['speaker_0', { name: 'Anna Weber', suggested: true }]]),
    });

    const speakers = await useCase.execute(
      new RenameRecordingSpeakerCommand(
        recording.id,
        'speaker_0',
        'Anna Weber',
      ),
    );

    expect(speakers).toContainEqual({
      number: 2,
      label: 'speaker_0',
      name: 'Anna Weber',
      suggested: false,
    });
    expect(stored.get('speaker_0')).toEqual({
      name: 'Anna Weber',
      suggested: false,
    });
  });

  it('clears the name so the speaker is unnamed again', async () => {
    const { useCase, stored } = setup({
      names: new Map([['speaker_0', { name: 'Daniel', suggested: true }]]),
    });

    const speakers = await useCase.execute(
      new RenameRecordingSpeakerCommand(recording.id, 'speaker_0', null),
    );

    expect(speakers).toContainEqual({
      number: 2,
      label: 'speaker_0',
      name: null,
      suggested: false,
    });
    expect(stored.has('speaker_0')).toBe(false);
  });

  it.each(['speaker_9', 'speaker_2'])(
    'refuses %s, a label that does not speak in the transcript, without storing a name',
    async (label) => {
      const { useCase, stored } = setup();

      await expect(
        useCase.execute(
          new RenameRecordingSpeakerCommand(recording.id, label, 'Daniel'),
        ),
      ).rejects.toThrow(RecordingSpeakerNotFoundError);
      expect(stored.size).toBe(0);
    },
  );

  it('refuses a user who may only read the recording, without storing a name', async () => {
    const { useCase, stored } = setup({
      access: () => Promise.reject(new UnauthorizedAccessError()),
    });

    await expect(
      useCase.execute(
        new RenameRecordingSpeakerCommand(recording.id, 'speaker_0', 'Daniel'),
      ),
    ).rejects.toThrow(UnauthorizedAccessError);
    expect(stored.size).toBe(0);
  });

  it('hides an unreadable recording as not found, whatever the label', async () => {
    const { useCase, stored } = setup({
      access: () => Promise.reject(new RecordingNotFoundError(recording.id)),
    });

    await expect(
      useCase.execute(
        new RenameRecordingSpeakerCommand(recording.id, 'speaker_9', 'Daniel'),
      ),
    ).rejects.toThrow(RecordingNotFoundError);
    expect(stored.size).toBe(0);
  });
});

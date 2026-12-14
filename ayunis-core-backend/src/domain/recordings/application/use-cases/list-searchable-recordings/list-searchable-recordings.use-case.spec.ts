import { randomUUID, type UUID } from 'crypto';
import type { SearchableRecording } from 'src/domain/recordings/application/models/recording-search.model';
import type {
  RecordingSpeaker,
  SpeakerName,
} from 'src/domain/recordings/application/models/recording-speaker.model';
import type { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository.port';
import type { RecordingSpeakersService } from 'src/domain/recordings/application/services/recording-speakers.service';
import type { SearchableRecordingsService } from 'src/domain/recordings/application/services/searchable-recordings.service';
import { ListSearchableRecordingsQuery } from './list-searchable-recordings.query';
import { ListSearchableRecordingsUseCase } from './list-searchable-recordings.use-case';

interface Meeting {
  recording: SearchableRecording;
  /** Speaker labels by number, and their names. */
  speakers: string[];
  names?: Record<string, string>;
}

function meeting(
  name: string,
  uploadedAt: string,
  speakerCount = 2,
  names: Record<string, string> = {},
): Meeting {
  return {
    recording: {
      id: randomUUID(),
      name,
      uploadedAt: new Date(uploadedAt),
      audioSourceId: randomUUID(),
    },
    speakers: Array.from(
      { length: speakerCount },
      (_, index) => `speaker_${index}`,
    ),
    names,
  };
}

describe(ListSearchableRecordingsUseCase.name, () => {
  function setup(meetings: Meeting[]) {
    const find = jest
      .fn()
      .mockResolvedValue(meetings.map(({ recording }) => recording));
    const transcriptsRead: UUID[] = [];
    const speakerNames = {
      findByRecordingIds: (ids: UUID[]) =>
        Promise.resolve(
          new Map(
            meetings
              .filter(
                ({ recording, names }) =>
                  ids.includes(recording.id) &&
                  Object.keys(names ?? {}).length > 0,
              )
              .map(({ recording, names }) => [
                recording.id,
                new Map(
                  Object.entries(names ?? {}).map(([label, name]) => [
                    label,
                    { name, suggested: false },
                  ]),
                ),
              ]),
          ),
        ),
    } as unknown as RecordingSpeakerNameRepository;
    const speakers = {
      speakersOfAudio: (
        audioSourceId: UUID,
        names: Map<string, SpeakerName>,
      ) => {
        transcriptsRead.push(audioSourceId);
        const found = meetings.find(
          ({ recording }) => recording.audioSourceId === audioSourceId,
        );
        return Promise.resolve(
          (found?.speakers ?? []).map((label, index): RecordingSpeaker => ({
            number: index + 1,
            label,
            name: names.get(label)?.name ?? null,
            suggested: false,
          })),
        );
      },
    } as unknown as RecordingSpeakersService;
    const useCase = new ListSearchableRecordingsUseCase(
      { find } as unknown as SearchableRecordingsService,
      speakerNames,
      speakers,
    );
    const list = async (
      filter: { name?: string; speaker?: string } = {},
      limit = 50,
    ) => {
      const { recordings, more } = await useCase.execute(
        new ListSearchableRecordingsQuery(
          null,
          { ...filter, uploaded: {} },
          limit,
        ),
      );
      return { names: recordings.map(({ name }) => name), more };
    };
    return { list, find, transcriptsRead };
  }

  const march = meeting('Gemeinderat März', '2026-03-02T09:00:00Z');
  const april = meeting('Gemeinderat April', '2026-04-06T09:00:00Z', 2, {
    speaker_0: 'Daniel Benner',
  });
  const council = meeting('Gemeinderatssitzung Mai', '2026-05-04T09:00:00Z');

  it('lists the newest recordings first and says when more match than the limit', async () => {
    const { list } = setup([march, council, april]);

    await expect(list({}, 2)).resolves.toEqual({
      names: ['Gemeinderatssitzung Mai', 'Gemeinderat April'],
      more: true,
    });
    await expect(list({}, 3)).resolves.toEqual({
      names: [
        'Gemeinderatssitzung Mai',
        'Gemeinderat April',
        'Gemeinderat März',
      ],
      more: false,
    });
  });

  it('finds recordings by whole words of their name, ignoring case', async () => {
    const { list } = setup([march, april, council]);

    expect((await list({ name: 'gemeinderat' })).names).toEqual([
      'Gemeinderat April',
      'Gemeinderat März',
    ]);
    expect((await list({ name: 'März Gemeinderat' })).names).toEqual([
      'Gemeinderat März',
    ]);
    expect((await list({ name: 'Gemeinde' })).names).toEqual([]);
  });

  it('finds a named speaker by whole words of the name without reading a transcript', async () => {
    const { list, transcriptsRead } = setup([march, april, council]);

    expect((await list({ speaker: 'benner' })).names).toEqual([
      'Gemeinderat April',
    ]);
    expect((await list({ speaker: 'Daniel Benner' })).names).toEqual([
      'Gemeinderat April',
    ]);
    expect((await list({ speaker: 'Dan' })).names).toEqual([]);
    expect(transcriptsRead).toEqual([]);
  });

  it('finds an unnamed speaker as "Speaker N", but not a named one by its number', async () => {
    const large = meeting('Bürgerversammlung', '2026-06-01T09:00:00Z', 12);
    const { list } = setup([march, april, large]);

    expect((await list({ speaker: 'Speaker 1' })).names).toEqual([
      'Bürgerversammlung',
      'Gemeinderat März',
    ]);
    expect((await list({ speaker: 'speaker 12' })).names).toEqual([
      'Bürgerversammlung',
    ]);
    expect((await list({ speaker: 'Speaker 2' })).names).toEqual([
      'Bürgerversammlung',
      'Gemeinderat April',
      'Gemeinderat März',
    ]);
  });

  it('combines the name and the speaker filter', async () => {
    const may = meeting('Gemeinderat Mai', '2026-05-04T09:00:00Z', 2, {
      speaker_1: 'Daniel Benner',
    });
    const { list } = setup([march, april, may, council]);

    expect(
      (await list({ name: 'Gemeinderat', speaker: 'Daniel' })).names,
    ).toEqual(['Gemeinderat Mai', 'Gemeinderat April']);
    expect((await list({ name: 'April', speaker: 'Daniel' })).names).toEqual([
      'Gemeinderat April',
    ]);
  });

  it('stops reading transcripts once one more recording than the limit has the speaker', async () => {
    const meetings = Array.from({ length: 30 }, (_, index) =>
      meeting(
        `Sitzung ${index}`,
        new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
      ),
    );
    const { list, transcriptsRead } = setup(meetings);

    const { names, more } = await list({ speaker: 'Speaker 1' }, 5);

    expect(names).toEqual([
      'Sitzung 29',
      'Sitzung 28',
      'Sitzung 27',
      'Sitzung 26',
      'Sitzung 25',
    ]);
    expect(more).toBe(true);
    expect(transcriptsRead.length).toBeLessThan(meetings.length);
  });
});

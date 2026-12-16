import { randomUUID, type UUID } from 'crypto';
import type { ContextService } from 'src/common/context/services/context.service';
import type { SearchableRecording } from 'src/domain/recordings/application/models/recording-search.model';
import type { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import type { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import type { RecordingSpeaker } from 'src/domain/recordings/application/models/recording-speaker.model';
import type { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';
import type { RecordingSpeakersService } from 'src/domain/recordings/application/services/recording-speakers.service';
import { SearchableRecordingsService } from 'src/domain/recordings/application/services/searchable-recordings.service';
import type { RecordingSummary } from 'src/domain/recordings/domain/recording-summary.entity';
import { recordingSummary } from 'src/domain/recordings/testing/recording-summary.fixtures';
import type { SearchContentUseCase } from 'src/domain/rag/indexers/application/use-cases/search-content/search-content.use-case';
import { IndexEntry } from 'src/domain/rag/indexers/domain/index-entry.entity';
import { IndexMatch } from 'src/domain/rag/indexers/domain/index-match.entity';
import type { FindContentChunksByIdsUseCase } from 'src/domain/sources/application/use-cases/find-content-chunks-by-ids/find-content-chunks-by-ids.use-case';
import { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';
import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import { TRANSCRIPT_SUMMARY_CHUNK_KIND } from 'src/domain/sources/domain/transcript-chunk-position';
import type { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import { WorkspaceNotFoundError } from 'src/domain/workspaces/application/workspaces.errors';
import { SearchRecordingsQuery } from './search-recordings.query';
import { SearchRecordingsUseCase } from './search-recordings.use-case';

describe(SearchRecordingsUseCase.name, () => {
  const userId = randomUUID();
  const orgId = randomUUID();
  const teamId = randomUUID();
  const workspaceId = randomUUID();
  const council: SearchableRecording = {
    id: randomUUID(),
    name: 'Gemeinderat März',
    uploadedAt: new Date('2026-03-02T09:30:00Z'),
    audioSourceId: randomUUID(),
  };

  function transcriptChunk(): TextSourceContentChunk {
    return new TextSourceContentChunk({
      content:
        '[00:00:03.000 - 00:00:03.900] Speaker 1: Der Haushalt ist beschlossen.',
      meta: {
        fileName: 'sitzung.mp3',
        start: 3,
        end: 3.9,
        speakers: ['speaker_0'],
      },
    });
  }

  const builtInMinutes = recordingSummary({ recordingId: council.id });
  const councilMinutes = recordingSummary({
    recordingId: council.id,
    template: {
      templateId: null,
      name: 'Ratsprotokoll',
      instructions: 'Gliedere nach Tagesordnungspunkten.',
    },
    createdWithRecording: false,
  });

  function summaryChunk(
    summaryId: UUID,
    content = '## Beschlüsse\n\nDer Haushalt ist beschlossen.',
  ): TextSourceContentChunk {
    return new TextSourceContentChunk({
      content,
      meta: { kind: TRANSCRIPT_SUMMARY_CHUNK_KIND, summaryId },
    });
  }

  function setup({
    recordings = [council],
    chunks = [transcriptChunk()],
    workspaceReadable = true,
    speakers = [],
    summaries = [builtInMinutes, councilMinutes],
  }: {
    recordings?: SearchableRecording[];
    chunks?: TextSourceContentChunk[];
    workspaceReadable?: boolean;
    speakers?: RecordingSpeaker[];
    summaries?: RecordingSummary[];
  } = {}) {
    const findSearchable = jest.fn().mockResolvedValue(recordings);
    const executeMulti = jest.fn().mockResolvedValue(
      chunks.map(
        (chunk) =>
          new IndexMatch({
            entry: new IndexEntry({
              relatedDocumentId: council.audioSourceId,
              relatedChunkId: chunk.id,
            }),
            matchedQueries: ['Haushalt'],
          }),
      ),
    );
    const context = {
      get: (key: string) =>
        ({ userId, orgId, role: 'user', systemRole: 'customer' })[key],
    } as unknown as ContextService;
    const searchable = new SearchableRecordingsService(
      { findSearchable } as unknown as RecordingRepository,
      {
        execute: () => Promise.resolve({ orgId, teamIds: [teamId] }),
      } as unknown as ListReadableCollectiveOwnersUseCase,
      {
        execute: () =>
          workspaceReadable
            ? Promise.resolve()
            : Promise.reject(new WorkspaceNotFoundError(workspaceId)),
      } as unknown as AssertWorkspaceReadAccessUseCase,
      context,
    );
    const useCase = new SearchRecordingsUseCase(
      searchable,
      { executeMulti } as unknown as SearchContentUseCase,
      {
        execute: (query: { chunkIds: UUID[] }) =>
          Promise.resolve(
            chunks
              .filter((chunk) => query.chunkIds.includes(chunk.id))
              .map((chunk) => ({
                chunk,
                sourceId: council.audioSourceId,
                sourceName: 'sitzung.mp3',
                sourceCreatedBy: SourceCreator.USER,
              })),
          ),
      } as unknown as FindContentChunksByIdsUseCase,
      {
        namedSpeakersOf: () => Promise.resolve(speakers),
      } as unknown as RecordingSpeakersService,
      {
        findByRecordingIds: (recordingIds: UUID[]) =>
          Promise.resolve(
            new Map(
              recordingIds.map((id) => [
                id,
                summaries.filter((summary) => summary.recordingId === id),
              ]),
            ),
          ),
      } as unknown as RecordingSummaryRepository,
      context,
    );
    return { useCase, findSearchable, executeMulti };
  }

  it('cites each match with its recording and its place in the transcript', async () => {
    const { useCase } = setup();

    const [result] = await useCase.execute(
      new SearchRecordingsQuery(['Haushalt'], null),
    );

    expect(result).toMatchObject({
      content: expect.stringContaining('Der Haushalt ist beschlossen.'),
      recording: {
        id: council.id,
        name: 'Gemeinderat März',
        uploadedAt: council.uploadedAt,
      },
      position: { kind: 'transcript', start: 3, end: 3.9, speakerNumbers: [1] },
      speakers: ['Speaker 1'],
      matchedQueries: ['Haushalt'],
    });
  });

  it('names the speakers of transcript and summary matches as they are named now, without reindexing', async () => {
    const { useCase } = setup({
      chunks: [
        transcriptChunk(),
        summaryChunk(
          builtInMinutes.id,
          '## Teilnehmende\n\n- {{speaker:1}}\n- {{speaker:2}}',
        ),
      ],
      speakers: [
        {
          number: 1,
          label: 'speaker_0',
          name: 'Daniel Benner',
          suggested: false,
        },
      ],
    });

    const [transcript, summary] = await useCase.execute(
      new SearchRecordingsQuery(['Haushalt'], null),
    );

    expect(transcript).toMatchObject({
      content:
        '[00:00:03.000 - 00:00:03.900] Daniel Benner: Der Haushalt ist beschlossen.',
      position: { speakerNumbers: [1] },
      speakers: ['Daniel Benner'],
    });
    expect(summary).toMatchObject({
      content: '## Teilnehmende\n\n- Daniel Benner\n- Speaker 2',
      speakers: [],
    });
  });

  it('names the template of the minutes each summary match is part of, as it was named when they were requested', async () => {
    const { useCase } = setup({
      chunks: [
        transcriptChunk(),
        summaryChunk(builtInMinutes.id),
        summaryChunk(councilMinutes.id),
      ],
    });

    const results = await useCase.execute(
      new SearchRecordingsQuery(['Haushalt'], null),
    );

    expect(results.map(({ summary }) => summary)).toEqual([
      null,
      { builtInTemplate: true, templateName: 'Standard minutes' },
      { builtInTemplate: false, templateName: 'Ratsprotokoll' },
    ]);
  });

  it('leaves out summary matches of minutes deleted since the index was searched', async () => {
    const { useCase } = setup({
      chunks: [
        summaryChunk(builtInMinutes.id),
        summaryChunk(councilMinutes.id),
      ],
      summaries: [councilMinutes],
    });

    const results = await useCase.execute(
      new SearchRecordingsQuery(['Haushalt'], null),
    );

    expect(results.map(({ summary }) => summary?.templateName)).toEqual([
      'Ratsprotokoll',
    ]);
  });

  it('searches the workspace recordings of a workspace chat only while the user can read the workspace', async () => {
    const readable = setup();
    await readable.useCase.execute(
      new SearchRecordingsQuery(['Haushalt'], workspaceId),
    );
    expect(readable.findSearchable.mock.calls[0][0]).toMatchObject({
      userId,
      owners: { orgId, teamIds: [teamId] },
      workspaceId,
    });

    const lost = setup({ workspaceReadable: false });
    await lost.useCase.execute(
      new SearchRecordingsQuery(['Haushalt'], workspaceId),
    );
    expect(lost.findSearchable.mock.calls[0][0]).toMatchObject({
      workspaceId: null,
    });
  });

  it('returns at most 20 matches in total', async () => {
    const chunks = Array.from({ length: 25 }, transcriptChunk);

    const results = await setup({ chunks }).useCase.execute(
      new SearchRecordingsQuery(['Haushalt', 'Beschluss', 'Etat'], null),
    );

    expect(results).toHaveLength(20);
  });

  it('finds nothing and embeds no query when the user can read no recording', async () => {
    const { useCase, executeMulti } = setup({ recordings: [] });

    await expect(
      useCase.execute(new SearchRecordingsQuery(['Haushalt'], null)),
    ).resolves.toEqual([]);
    expect(executeMulti).not.toHaveBeenCalled();
  });
});

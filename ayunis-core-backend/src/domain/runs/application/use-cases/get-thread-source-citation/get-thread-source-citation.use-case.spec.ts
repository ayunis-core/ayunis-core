import { randomUUID, type UUID } from 'crypto';
import type { ThreadCitationContext } from 'src/domain/threads/application/models/thread-citation-context.model';
import type { FindThreadCitationContextUseCase } from 'src/domain/threads/application/use-cases/find-thread-citation-context/find-thread-citation-context.use-case';
import type { FindSourceCitationTargetUseCase } from 'src/domain/sources/application/use-cases/find-source-citation-target/find-source-citation-target.use-case';
import type { BuildWorkspaceRunContextUseCase } from 'src/domain/workspaces/application/use-cases/build-workspace-run-context/build-workspace-run-context.use-case';
import type { FindOneSkillUseCase } from 'src/domain/skills/application/use-cases/find-one-skill/find-one-skill.use-case';
import type { GetKnowledgeBaseDocumentTextUseCase } from 'src/domain/knowledge-bases/application/use-cases/get-knowledge-base-document-text/get-knowledge-base-document-text.use-case';
import type { FindActiveKnowledgeBasesUseCase } from 'src/domain/knowledge-bases/application/use-cases/find-active-knowledge-bases/find-active-knowledge-bases.use-case';
import { PersonalKnowledgeBase } from 'src/domain/knowledge-bases/domain/personal-knowledge-base.entity';
import { FileSource } from 'src/domain/sources/domain/sources/text-source.entity';
import { FileType, TextType } from 'src/domain/sources/domain/source-type.enum';
import { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import type { SourceCitationTarget } from 'src/domain/sources/application/models/source-citation-target.model';
import type { WorkspaceRunContext } from 'src/domain/workspaces/domain/workspace-run-context.entity';
import { WorkspaceNotFoundError } from 'src/domain/workspaces/application/workspaces.errors';
import { ThreadNotFoundError } from 'src/domain/threads/application/threads.errors';
import { SourceCitationNotFoundError } from 'src/domain/runs/application/runs.errors';
import { SkillNotFoundError } from 'src/domain/skills/application/skills.errors';
import {
  DocumentNotInKnowledgeBaseError,
  KnowledgeBaseNotFoundError,
} from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import type { FindCitedRecordingContentUseCase } from 'src/domain/recordings/application/use-cases/find-cited-recording-content/find-cited-recording-content.use-case';
import {
  RecordingNotFoundError,
  RecordingSummaryNotFoundError,
} from 'src/domain/recordings/application/recordings.errors';
import { GetThreadSourceCitationQuery } from './get-thread-source-citation.query';
import { GetThreadSourceCitationUseCase } from './get-thread-source-citation.use-case';

describe('GetThreadSourceCitationUseCase', () => {
  const threadId = randomUUID();
  const userId = randomUUID();
  const orgId = randomUUID();
  const chunkId = randomUUID();
  let findThreadCitationContextUseCase: jest.Mocked<FindThreadCitationContextUseCase>;
  let findCitationTargetUseCase: jest.Mocked<FindSourceCitationTargetUseCase>;
  let findOneSkillUseCase: jest.Mocked<FindOneSkillUseCase>;
  let getKnowledgeBaseDocumentTextUseCase: jest.Mocked<GetKnowledgeBaseDocumentTextUseCase>;
  let findActiveKnowledgeBasesUseCase: jest.Mocked<FindActiveKnowledgeBasesUseCase>;
  let buildWorkspaceRunContextUseCase: jest.Mocked<BuildWorkspaceRunContextUseCase>;
  let findCitedRecordingContentUseCase: jest.Mocked<FindCitedRecordingContentUseCase>;
  let useCase: GetThreadSourceCitationUseCase;

  beforeEach(() => {
    findThreadCitationContextUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<FindThreadCitationContextUseCase>;
    findCitationTargetUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<FindSourceCitationTargetUseCase>;
    findOneSkillUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<FindOneSkillUseCase>;
    getKnowledgeBaseDocumentTextUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<GetKnowledgeBaseDocumentTextUseCase>;
    findActiveKnowledgeBasesUseCase = {
      execute: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<FindActiveKnowledgeBasesUseCase>;
    buildWorkspaceRunContextUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<BuildWorkspaceRunContextUseCase>;
    findCitedRecordingContentUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<FindCitedRecordingContentUseCase>;
    useCase = new GetThreadSourceCitationUseCase(
      findThreadCitationContextUseCase,
      findCitationTargetUseCase,
      findOneSkillUseCase,
      getKnowledgeBaseDocumentTextUseCase,
      findActiveKnowledgeBasesUseCase,
      buildWorkspaceRunContextUseCase,
      findCitedRecordingContentUseCase,
    );
  });

  function source(
    id = randomUUID(),
    createdBy = SourceCreator.USER,
  ): FileSource {
    return new FileSource({
      id,
      name: 'Municipal Budget 2026.pdf',
      fileType: FileType.PDF,
      type: TextType.FILE,
      createdBy,
      status: SourceStatus.READY,
    });
  }

  function target(
    params: {
      sourceId?: UUID;
      knowledgeBaseId?: UUID | null;
      recordingId?: UUID | null;
      createdBy?: SourceCreator;
      status?: SourceStatus;
      sourceUrl?: string | null;
      chunkUrl?: string;
    } = {},
  ): SourceCitationTarget {
    return {
      chunk: new TextSourceContentChunk({
        id: chunkId,
        content: 'Funding increases by ten percent.',
        meta: {
          startLine: 8,
          endLine: 9,
          startCharOffset: 120,
          endCharOffset: 161,
          ...(params.chunkUrl ? { url: params.chunkUrl } : {}),
        },
      }),
      source: {
        id: params.sourceId ?? randomUUID(),
        name: 'Municipal Budget 2026.pdf',
        createdBy: params.createdBy ?? SourceCreator.USER,
        status: params.status ?? SourceStatus.READY,
        knowledgeBaseId: params.knowledgeBaseId ?? null,
        recordingId: params.recordingId ?? null,
        url: params.sourceUrl ?? null,
      },
    };
  }

  function thread(
    params: {
      directSourceIds?: UUID[];
      skillSource?: { sourceId: UUID; skillId: UUID };
      knowledgeBaseIds?: UUID[];
      workspaceId?: UUID | null;
    } = {},
  ): ThreadCitationContext {
    return {
      userId,
      workspaceId: params.workspaceId ?? null,
      sourceAssignments: [
        ...(params.directSourceIds ?? []).map((sourceId) => ({
          sourceId,
          originSkillId: null,
        })),
        ...(params.skillSource
          ? [
              {
                sourceId: params.skillSource.sourceId,
                originSkillId: params.skillSource.skillId,
              },
            ]
          : []),
      ],
      knowledgeBaseAssignments: (params.knowledgeBaseIds ?? []).map(
        (knowledgeBaseId) => ({ knowledgeBaseId, originSkillId: null }),
      ),
    };
  }

  function workspaceContext(params: {
    knowledgeBaseIds?: UUID[];
  }): WorkspaceRunContext {
    return {
      instruction: null,
      skills: [],
      knowledgeBases: [],
      runtimeKnowledgeBases: (params.knowledgeBaseIds ?? []).map((id) => ({
        id,
        name: 'Workspace policies',
        description: null,
        documentCount: 1,
        isActive: true,
      })),
    };
  }

  function expectedResult(citationTarget: SourceCitationTarget) {
    return {
      chunk: {
        id: citationTarget.chunk.id,
        content: citationTarget.chunk.content,
        startLine: 8,
        endLine: 9,
      },
      source: {
        id: citationTarget.source.id,
        name: citationTarget.source.name,
        url: citationTarget.source.url,
      },
      recording: null,
    };
  }

  async function executeFor(
    currentThread: ThreadCitationContext,
    citationTarget: SourceCitationTarget | null,
  ) {
    findThreadCitationContextUseCase.execute.mockResolvedValue(currentThread);
    findCitationTargetUseCase.execute.mockResolvedValue(citationTarget);
    return useCase.execute(
      new GetThreadSourceCitationQuery(threadId, chunkId, orgId),
    );
  }

  it('returns the same citation 404 when the thread is inaccessible', async () => {
    findThreadCitationContextUseCase.execute.mockRejectedValue(
      new ThreadNotFoundError(threadId, userId),
    );

    await expect(
      useCase.execute(
        new GetThreadSourceCitationQuery(threadId, chunkId, orgId),
      ),
    ).rejects.toThrow(SourceCitationNotFoundError);
    expect(findCitationTargetUseCase.execute).not.toHaveBeenCalled();
    expect(buildWorkspaceRunContextUseCase.execute).not.toHaveBeenCalled();
  });

  it('returns a direct citation without building workspace context', async () => {
    const citationTarget = target();

    await expect(
      executeFor(
        thread({
          directSourceIds: [citationTarget.source.id],
          workspaceId: randomUUID(),
        }),
        citationTarget,
      ),
    ).resolves.toEqual(expectedResult(citationTarget));
    expect(findOneSkillUseCase.execute).not.toHaveBeenCalled();
    expect(getKnowledgeBaseDocumentTextUseCase.execute).not.toHaveBeenCalled();
    expect(buildWorkspaceRunContextUseCase.execute).not.toHaveBeenCalled();
  });

  it('does not treat a persisted skill source assignment as current access', async () => {
    const citationTarget = target();
    const skillId = randomUUID();
    findOneSkillUseCase.execute.mockRejectedValue(
      new SkillNotFoundError(skillId),
    );

    await expect(
      executeFor(
        thread({
          skillSource: {
            sourceId: citationTarget.source.id,
            skillId,
          },
        }),
        citationTarget,
      ),
    ).rejects.toThrow(SourceCitationNotFoundError);
  });

  it('returns a skill source only while the skill remains accessible', async () => {
    const citationTarget = target();
    const skillId = randomUUID();
    findOneSkillUseCase.execute.mockResolvedValue({
      skill: { sourceIds: [citationTarget.source.id] },
    } as unknown as Awaited<ReturnType<FindOneSkillUseCase['execute']>>);

    await expect(
      executeFor(
        thread({
          skillSource: { sourceId: citationTarget.source.id, skillId },
        }),
        citationTarget,
      ),
    ).resolves.toEqual(expectedResult(citationTarget));
  });

  it('rejects an accessible skill that no longer contains the source', async () => {
    const citationTarget = target();
    const skillId = randomUUID();
    findOneSkillUseCase.execute.mockResolvedValue({
      skill: { sourceIds: [] },
    } as unknown as Awaited<ReturnType<FindOneSkillUseCase['execute']>>);

    await expect(
      executeFor(
        thread({
          skillSource: { sourceId: citationTarget.source.id, skillId },
        }),
        citationTarget,
      ),
    ).rejects.toThrow(SourceCitationNotFoundError);
  });

  it('uses a chunk-specific URL when available', async () => {
    const citationTarget = target({
      sourceUrl: 'https://example.com',
      chunkUrl: 'https://example.com/relevant-page',
    });

    const result = await executeFor(
      thread({ directSourceIds: [citationTarget.source.id] }),
      citationTarget,
    );

    expect(result.source.url).toBe('https://example.com/relevant-page');
  });

  it('falls back to the source root URL when the chunk has no URL', async () => {
    const citationTarget = target({ sourceUrl: 'https://example.com' });

    const result = await executeFor(
      thread({ directSourceIds: [citationTarget.source.id] }),
      citationTarget,
    );

    expect(result.source.url).toBe('https://example.com');
  });

  it('returns a citation for a document in an active personal knowledge base without a thread assignment', async () => {
    const knowledgeBaseId = randomUUID();
    const citationTarget = target({ knowledgeBaseId });
    findActiveKnowledgeBasesUseCase.execute.mockResolvedValue([
      new PersonalKnowledgeBase({
        id: knowledgeBaseId,
        name: 'Municipal regulations',
        orgId,
        userId,
      }),
    ]);

    await expect(executeFor(thread(), citationTarget)).resolves.toEqual(
      expectedResult(citationTarget),
    );
    expect(findActiveKnowledgeBasesUseCase.execute).toHaveBeenCalledWith({
      knowledgeBaseId,
      sourceId: citationTarget.source.id,
    });
    expect(getKnowledgeBaseDocumentTextUseCase.execute).not.toHaveBeenCalled();
  });

  it('rejects an inactive knowledge base document without a thread assignment', async () => {
    const knowledgeBaseId = randomUUID();
    const citationTarget = target({ knowledgeBaseId });

    await expect(executeFor(thread(), citationTarget)).rejects.toThrow(
      SourceCitationNotFoundError,
    );
    expect(getKnowledgeBaseDocumentTextUseCase.execute).not.toHaveBeenCalled();
  });

  it('does not treat a persisted knowledge base assignment as current access', async () => {
    const knowledgeBaseId = randomUUID();
    const citationTarget = target({ knowledgeBaseId });
    getKnowledgeBaseDocumentTextUseCase.execute.mockRejectedValue(
      new KnowledgeBaseNotFoundError(knowledgeBaseId),
    );

    await expect(
      executeFor(
        thread({ knowledgeBaseIds: [knowledgeBaseId] }),
        citationTarget,
      ),
    ).rejects.toThrow(SourceCitationNotFoundError);
  });

  it('rejects a source removed from an otherwise accessible knowledge base', async () => {
    const knowledgeBaseId = randomUUID();
    const citationTarget = target({ knowledgeBaseId });
    getKnowledgeBaseDocumentTextUseCase.execute.mockRejectedValue(
      new DocumentNotInKnowledgeBaseError(
        citationTarget.source.id,
        knowledgeBaseId,
      ),
    );

    await expect(
      executeFor(
        thread({ knowledgeBaseIds: [knowledgeBaseId] }),
        citationTarget,
      ),
    ).rejects.toThrow(SourceCitationNotFoundError);
  });

  it('uses thread execution access for an assigned knowledge base', async () => {
    const knowledgeBaseId = randomUUID();
    const citationTarget = target({ knowledgeBaseId });
    getKnowledgeBaseDocumentTextUseCase.execute.mockImplementation((query) => {
      if (query.threadId !== threadId) {
        throw new KnowledgeBaseNotFoundError(knowledgeBaseId);
      }
      return Promise.resolve(source(citationTarget.source.id));
    });

    await expect(
      executeFor(
        thread({ knowledgeBaseIds: [knowledgeBaseId] }),
        citationTarget,
      ),
    ).resolves.toEqual(expectedResult(citationTarget));
  });

  it('returns the citation 404 when the assigned workspace is inaccessible', async () => {
    const workspaceId = randomUUID();
    buildWorkspaceRunContextUseCase.execute.mockRejectedValue(
      new WorkspaceNotFoundError(workspaceId),
    );

    await expect(executeFor(thread({ workspaceId }), target())).rejects.toThrow(
      SourceCitationNotFoundError,
    );
  });

  it('returns a citation for a document in a workspace runtime knowledge base', async () => {
    const workspaceId = randomUUID();
    const knowledgeBaseId = randomUUID();
    const citationTarget = target({ knowledgeBaseId });
    buildWorkspaceRunContextUseCase.execute.mockResolvedValue(
      workspaceContext({ knowledgeBaseIds: [knowledgeBaseId] }),
    );

    await expect(
      executeFor(thread({ workspaceId }), citationTarget),
    ).resolves.toEqual(expectedResult(citationTarget));
  });

  describe('a recording chunk', () => {
    const recordingId = randomUUID();
    const workspaceId = randomUUID();
    const recording = {
      id: recordingId,
      name: 'Gemeinderat März',
      uploadedAt: new Date('2026-03-02T09:30:00Z'),
    };

    function transcriptTarget(): SourceCitationTarget {
      return {
        chunk: new TextSourceContentChunk({
          id: chunkId,
          content:
            '[00:00:01.600 - 00:00:02.800] Speaker 2: Danke, wir beginnen mit dem Haushalt.',
          meta: {
            fileName: 'sitzung.mp3',
            start: 1.6,
            end: 2.8,
            speakers: ['speaker_1'],
          },
        }),
        source: { ...target({ recordingId }).source, name: 'sitzung.mp3' },
      };
    }

    function summaryTarget(): SourceCitationTarget {
      return {
        chunk: new TextSourceContentChunk({
          id: chunkId,
          content: '## Beschlüsse\n\nDer Haushalt ist beschlossen.',
          meta: { kind: 'summary', summaryId: randomUUID() },
        }),
        source: { ...target({ recordingId }).source, name: 'sitzung.mp3' },
      };
    }

    it('returns the recording, the time range and the text with its speakers named while the recording search can still find it in this chat', async () => {
      const named =
        '[00:00:01.600 - 00:00:02.800] Daniel Benner: Danke, wir beginnen mit dem Haushalt.';
      const speakers = [{ number: 2, name: 'Daniel Benner' }];
      findCitedRecordingContentUseCase.execute.mockResolvedValue({
        recording,
        content: named,
        speakers,
        summary: null,
      });

      const result = await executeFor(
        thread({ workspaceId }),
        transcriptTarget(),
      );

      expect(result.chunk.content).toBe(named);
      expect(result.recording).toEqual({
        ...recording,
        position: {
          kind: 'transcript',
          start: 1.6,
          end: 2.8,
          speakerNumbers: [2],
        },
        speakers,
        summary: null,
      });
      expect(findCitedRecordingContentUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          recordingId,
          workspaceId,
          content: transcriptTarget().chunk.content,
          position: expect.objectContaining({ speakerNumbers: [2] }) as never,
        }),
      );
    });

    it('returns the citation 404 once the recording can no longer be read in this chat', async () => {
      findCitedRecordingContentUseCase.execute.mockRejectedValue(
        new RecordingNotFoundError(recordingId),
      );

      await expect(executeFor(thread(), transcriptTarget())).rejects.toThrow(
        SourceCitationNotFoundError,
      );
    });

    it('returns the citation 404 once the cited minutes are deleted', async () => {
      findCitedRecordingContentUseCase.execute.mockRejectedValue(
        new RecordingSummaryNotFoundError(randomUUID()),
      );

      await expect(executeFor(thread(), summaryTarget())).rejects.toThrow(
        SourceCitationNotFoundError,
      );
    });
  });

  it('returns the citation 404 for an unrelated source', async () => {
    await expect(executeFor(thread(), target())).rejects.toThrow(
      SourceCitationNotFoundError,
    );
  });

  it('returns the citation 404 for a system-only source', async () => {
    const citationTarget = target({ createdBy: SourceCreator.SYSTEM });

    await expect(
      executeFor(
        thread({ directSourceIds: [citationTarget.source.id] }),
        citationTarget,
      ),
    ).rejects.toThrow(SourceCitationNotFoundError);
  });

  it('still shows a citation while its source is re-indexed', async () => {
    const citationTarget = target({ status: SourceStatus.REINDEXING });

    await expect(
      executeFor(
        thread({ directSourceIds: [citationTarget.source.id] }),
        citationTarget,
      ),
    ).resolves.toEqual(expectedResult(citationTarget));
  });

  it('returns the citation 404 for a source that is not ready', async () => {
    const citationTarget = target({ status: SourceStatus.PROCESSING });

    await expect(
      executeFor(
        thread({ directSourceIds: [citationTarget.source.id] }),
        citationTarget,
      ),
    ).rejects.toThrow(SourceCitationNotFoundError);
  });

  it('returns the citation 404 when the chunk does not exist', async () => {
    await expect(executeFor(thread(), null)).rejects.toThrow(
      SourceCitationNotFoundError,
    );
  });
});

import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import {
  createLoggerMock,
  type LoggerMock,
} from 'src/common/testing/logger.mock';
import { CreateThreadUseCase } from './create-thread.use-case';
import { CreateThreadCommand } from './create-thread.command';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { GetPermittedLanguageModelUseCase } from 'src/domain/models/application/use-cases/get-permitted-language-model/get-permitted-language-model.use-case';
import { ContextService } from 'src/common/context/services/context.service';
import { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { Thread } from 'src/domain/threads/domain/thread.entity';
import { ThreadCreationError } from 'src/domain/threads/application/threads.errors';
import { NoModelProvidedError } from 'src/domain/threads/domain/threads.errors';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import type { UUID } from 'crypto';
import { ResolveModelModesUseCase } from 'src/domain/models/application/use-cases/resolve-model-modes/resolve-model-modes.use-case';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { ModelModeUnavailableError } from 'src/domain/threads/application/threads.errors';
import { ConflictingModelSelectionError } from 'src/domain/threads/domain/threads.errors';
import { FindNotificationUseCase } from 'src/domain/notifications/application/use-cases/find-notification/find-notification.use-case';
import { NotificationNotFoundError } from 'src/domain/notifications/application/notifications.errors';
import { aNotification } from 'src/domain/notifications/testing/notification.fixtures';
import { FindCitedRecordingUseCase } from 'src/domain/recordings/application/use-cases/find-cited-recording/find-cited-recording.use-case';
import { RecordingNotFoundError } from 'src/domain/recordings/application/recordings.errors';
import { FindReleaseNoteUseCase } from 'src/domain/release-notes/application/use-cases/find-release-note/find-release-note.use-case';
import { ReleaseNoteNotFoundError } from 'src/domain/release-notes/application/release-notes.errors';
import { TEST_RELEASE_NOTE_ID } from 'src/domain/release-notes/testing/release-note.fixtures';
import { ThreadOriginKind } from 'src/domain/threads/domain/thread-origin';
import { GetMcpIntegrationsByIdsUseCase } from 'src/domain/mcp/application/use-cases/get-mcp-integrations-by-ids/get-mcp-integrations-by-ids.use-case';
import { McpIntegrationNotFoundError } from 'src/domain/mcp/application/mcp.errors';
import { FindAccessibleKnowledgeBasesByIdsUseCase } from 'src/domain/knowledge-bases/application/use-cases/find-accessible-knowledge-bases-by-ids/find-accessible-knowledge-bases-by-ids.use-case';
import { KnowledgeBaseNotFoundError } from 'src/domain/knowledge-bases/application/knowledge-bases.errors';

describe('CreateThreadUseCase', () => {
  let useCase: CreateThreadUseCase;
  let threadsRepository: jest.Mocked<ThreadsRepository>;
  let getPermittedLanguageModelUseCase: jest.Mocked<GetPermittedLanguageModelUseCase>;
  let contextService: jest.Mocked<ContextService>;
  let logger: LoggerMock;

  const mockUserId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
  const mockOrgId = '123e4567-e89b-12d3-a456-426614174001' as UUID;
  const mockModelId = '123e4567-e89b-12d3-a456-426614174002' as UUID;

  const resolveModelModes = { execute: jest.fn() };
  const findNotification = { execute: jest.fn() };
  const findReleaseNote = { execute: jest.fn() };
  const findCitedRecording = { execute: jest.fn() };
  const getMcpIntegrationsByIds = { execute: jest.fn() };
  const findAccessibleKnowledgeBases = { execute: jest.fn() };

  beforeEach(async () => {
    logger = createLoggerMock();
    const mockThreadsRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const mockGetPermittedLanguageModelUseCase = {
      execute: jest.fn(),
    };

    const mockContextService = {
      get: jest.fn((key: string) => {
        if (key === 'userId') return mockUserId;
        if (key === 'orgId') return mockOrgId;
        return undefined;
      }),
    } as unknown as jest.Mocked<ContextService>;

    const mockAssertWorkspaceReadAccessUseCase = {
      execute: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateThreadUseCase,
        { provide: ThreadsRepository, useValue: mockThreadsRepository },
        {
          provide: GetPermittedLanguageModelUseCase,
          useValue: mockGetPermittedLanguageModelUseCase,
        },
        { provide: ContextService, useValue: mockContextService },
        { provide: ResolveModelModesUseCase, useValue: resolveModelModes },
        {
          provide: AssertWorkspaceReadAccessUseCase,
          useValue: mockAssertWorkspaceReadAccessUseCase,
        },
        { provide: FindNotificationUseCase, useValue: findNotification },
        { provide: FindReleaseNoteUseCase, useValue: findReleaseNote },
        { provide: FindCitedRecordingUseCase, useValue: findCitedRecording },
        {
          provide: GetMcpIntegrationsByIdsUseCase,
          useValue: getMcpIntegrationsByIds,
        },
        {
          provide: FindAccessibleKnowledgeBasesByIdsUseCase,
          useValue: findAccessibleKnowledgeBases,
        },
      ],
    }).compile();

    useCase = module.get<CreateThreadUseCase>(CreateThreadUseCase);
    threadsRepository = module.get(ThreadsRepository);
    getPermittedLanguageModelUseCase = module.get(
      GetPermittedLanguageModelUseCase,
    );
    contextService = module.get(ContextService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('execute', () => {
    it('should create a thread with model successfully', async () => {
      // Arrange
      const command = new CreateThreadCommand({
        modelId: mockModelId,
      });

      const now = new Date();
      const languageModel = new LanguageModel({
        name: 'Test Model',
        aliases: ['Test Model'],
        provider: ModelProvider.OPENAI,
        displayName: 'Test Model',
        canStream: true,
        isReasoning: false,
        isArchived: false,
        canUseTools: false,
        canVision: false,
        contextWindowSize: 128_000,
        createdAt: now,
        updatedAt: now,
      });
      const mockModel = new PermittedLanguageModel({
        id: mockModelId,
        model: languageModel,
        orgId: mockOrgId,
        isDefault: false,
        createdAt: now,
        updatedAt: now,
      });

      const mockCreatedThread = new Thread({
        userId: mockUserId,
        model: mockModel,
        messages: [],
        createdAt: now,
        updatedAt: now,
      });

      getPermittedLanguageModelUseCase.execute.mockResolvedValue(mockModel);
      threadsRepository.create.mockResolvedValue(mockCreatedThread);

      const getModelExecuteSpy = jest.spyOn(
        getPermittedLanguageModelUseCase,
        'execute',
      );

      // Act
      const result = await useCase.execute(command);

      // Assert
      expect(getModelExecuteSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: command.modelId,
        }),
      );
      expect(threadsRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: mockUserId,
          model: mockModel,
        }),
      );
      expect(contextService.get).toHaveBeenCalledWith('userId');
      expect(result).toBeTruthy();
    });

    it('should throw NoModelProvidedError when no model is provided', async () => {
      // Arrange
      const command = new CreateThreadCommand({});

      // Act & Assert
      await expect(useCase.execute(command)).rejects.toThrow(
        NoModelProvidedError,
      );
      expect(getPermittedLanguageModelUseCase.execute).not.toHaveBeenCalled();
      expect(threadsRepository.create).not.toHaveBeenCalled();
    });

    it('should propagate UnauthorizedAccessError when the model is not permitted', async () => {
      // Arrange
      const command = new CreateThreadCommand({
        modelId: mockModelId,
      });

      getPermittedLanguageModelUseCase.execute.mockRejectedValue(
        new UnauthorizedAccessError(),
      );

      // Act & Assert
      await expect(useCase.execute(command)).rejects.toThrow(
        UnauthorizedAccessError,
      );
      expect(threadsRepository.create).not.toHaveBeenCalled();
    });

    it('should log execution details', async () => {
      // Arrange
      const command = new CreateThreadCommand({
        modelId: mockModelId,
      });

      const now = new Date();
      const languageModel = new LanguageModel({
        name: 'Test Model',
        aliases: ['Test Model'],
        provider: ModelProvider.OPENAI,
        displayName: 'Test Model',
        canStream: true,
        isReasoning: false,
        isArchived: false,
        createdAt: now,
        updatedAt: now,
        canUseTools: false,
        canVision: false,
        contextWindowSize: 128_000,
      });
      const mockModel = new PermittedLanguageModel({
        id: mockModelId,
        model: languageModel,
        orgId: mockOrgId,
        isDefault: false,
        createdAt: now,
        updatedAt: now,
      });

      const mockCreatedThread = new Thread({
        userId: mockUserId,
        model: mockModel,
        messages: [],
        createdAt: now,
        updatedAt: now,
      });

      getPermittedLanguageModelUseCase.execute.mockResolvedValue(mockModel);
      threadsRepository.create.mockResolvedValue(mockCreatedThread);

      const getModelExecuteSpy = jest.spyOn(
        getPermittedLanguageModelUseCase,
        'execute',
      );

      // Act
      await useCase.execute(command);

      // Assert
      expect(logger.log).toHaveBeenCalledWith('execute');
      expect(getModelExecuteSpy).toHaveBeenCalled();
    });

    it('should handle repository creation errors', async () => {
      // Arrange
      const command = new CreateThreadCommand({
        modelId: mockModelId,
      });

      const now = new Date();
      const languageModel = new LanguageModel({
        name: 'Test Model',
        aliases: ['Test Model'],
        provider: ModelProvider.OPENAI,
        displayName: 'Test Model',
        canStream: true,
        isReasoning: false,
        isArchived: false,
        canUseTools: false,
        canVision: false,
        contextWindowSize: 128_000,
        createdAt: now,
        updatedAt: now,
      });
      const mockModel = new PermittedLanguageModel({
        id: mockModelId,
        model: languageModel,
        orgId: mockOrgId,
        isDefault: false,
        createdAt: now,
        updatedAt: now,
      });

      getPermittedLanguageModelUseCase.execute.mockResolvedValue(mockModel);

      const repositoryError = new Error('Database connection failed');
      threadsRepository.create.mockRejectedValue(repositoryError);

      const getModelExecuteSpy = jest.spyOn(
        getPermittedLanguageModelUseCase,
        'execute',
      );

      // Act & Assert
      await expect(useCase.execute(command)).rejects.toThrow(
        ThreadCreationError,
      );
      expect(logger.error).toHaveBeenCalledWith(
        { userId: mockUserId, err: repositoryError },
        'Failed to create thread',
      );
      expect(getModelExecuteSpy).toHaveBeenCalled();
    });
  });

  describe('with a mode', () => {
    const permit = (anonymousOnly: boolean) =>
      new PermittedLanguageModel({
        model: new LanguageModel({
          name: 'mistral-large',
          aliases: ['mistral-large'],
          provider: ModelProvider.MISTRAL,
          displayName: 'Mistral Large',
          canStream: true,
          isReasoning: false,
          isArchived: false,
          canUseTools: true,
          canVision: false,
          contextWindowSize: 128_000,
        }),
        orgId: mockOrgId,
        anonymousOnly,
      });
    const standard = permit(false);
    const anonymousOnly = permit(true);

    beforeEach(() => {
      resolveModelModes.execute.mockResolvedValue([
        {
          mode: ModelMode.AUTO,
          permittedModel: standard,
          anonymousPermittedModel: anonymousOnly,
        },
        {
          mode: ModelMode.MAX,
          permittedModel: null,
          anonymousPermittedModel: null,
        },
      ]);
      threadsRepository.create.mockImplementation((t: Thread) =>
        Promise.resolve(t),
      );
    });

    it('binds the resolved model and stores the mode on the thread', async () => {
      const thread = await useCase.execute(
        new CreateThreadCommand({ mode: ModelMode.AUTO }),
      );

      expect(thread.model?.id).toBe(standard.id);
      expect(thread.mode).toBe(ModelMode.AUTO);
      expect(thread.isAnonymous).toBe(false);
      expect(getPermittedLanguageModelUseCase.execute).not.toHaveBeenCalled();
    });

    it('uses the anonymous resolution when anonymous mode is on', async () => {
      const thread = await useCase.execute(
        new CreateThreadCommand({ mode: ModelMode.AUTO, isAnonymous: true }),
      );

      expect(thread.model?.id).toBe(anonymousOnly.id);
      expect(thread.isAnonymous).toBe(true);
    });

    it('makes the thread anonymous when the mode only resolves to an anonymous-only model', async () => {
      resolveModelModes.execute.mockResolvedValue([
        {
          mode: ModelMode.AUTO,
          permittedModel: null,
          anonymousPermittedModel: anonymousOnly,
        },
      ]);

      const thread = await useCase.execute(
        new CreateThreadCommand({ mode: ModelMode.AUTO }),
      );

      expect(thread.model?.id).toBe(anonymousOnly.id);
      expect(thread.isAnonymous).toBe(true);
    });

    it('rejects a mode that resolves to no model', async () => {
      await expect(
        useCase.execute(new CreateThreadCommand({ mode: ModelMode.MAX })),
      ).rejects.toThrow(ModelModeUnavailableError);
      expect(threadsRepository.create).not.toHaveBeenCalled();
    });

    it('rejects a request carrying both a model and a mode', async () => {
      await expect(
        useCase.execute(
          new CreateThreadCommand({
            modelId: mockModelId,
            mode: ModelMode.AUTO,
          }),
        ),
      ).rejects.toThrow(ConflictingModelSelectionError);
    });

    it('leaves mode empty when an individual model is chosen', async () => {
      getPermittedLanguageModelUseCase.execute.mockResolvedValue(standard);

      const thread = await useCase.execute(
        new CreateThreadCommand({ modelId: mockModelId }),
      );

      expect(thread.mode).toBeNull();
    });
  });

  describe('from a token client', () => {
    beforeEach(() => {
      getPermittedLanguageModelUseCase.execute.mockResolvedValue(
        new PermittedLanguageModel({
          id: mockModelId,
          model: new LanguageModel({
            name: 'mistral-large',
            aliases: ['mistral-large'],
            provider: ModelProvider.MISTRAL,
            displayName: 'Mistral Large',
            canStream: true,
            isReasoning: false,
            isArchived: false,
            canUseTools: true,
            canVision: false,
            contextWindowSize: 128_000,
          }),
          orgId: mockOrgId,
        }),
      );
      threadsRepository.create.mockImplementation((t: Thread) =>
        Promise.resolve(t),
      );
    });

    it("marks a chat started in the Outlook pane with the session's client", async () => {
      contextService.get.mockImplementation(
        ((key: string) =>
          ({ userId: mockUserId, orgId: mockOrgId, client: 'outlook' })[
            key
          ]) as never,
      );

      const thread = await useCase.execute(
        new CreateThreadCommand({ modelId: mockModelId }),
      );

      expect(thread.client).toBe('outlook');
    });

    it('leaves a web chat without a client', async () => {
      const thread = await useCase.execute(
        new CreateThreadCommand({ modelId: mockModelId }),
      );

      expect(thread.client).toBeNull();
    });
  });

  describe('about a notification', () => {
    const notification = aNotification();
    const notificationOrigin = {
      kind: ThreadOriginKind.NOTIFICATION,
      notificationId: notification.id,
    } as const;
    const standard = new PermittedLanguageModel({
      id: mockModelId,
      model: new LanguageModel({
        name: 'mistral-large',
        aliases: ['mistral-large'],
        provider: ModelProvider.MISTRAL,
        displayName: 'Mistral Large',
        canStream: true,
        isReasoning: false,
        isArchived: false,
        canUseTools: true,
        canVision: false,
        contextWindowSize: 128_000,
      }),
      orgId: mockOrgId,
      anonymousOnly: false,
    });

    beforeEach(() => {
      getPermittedLanguageModelUseCase.execute.mockResolvedValue(standard);
      threadsRepository.create.mockImplementation((t: Thread) =>
        Promise.resolve(t),
      );
    });

    it("links a regular chat to the user's notification", async () => {
      findNotification.execute.mockResolvedValue(notification);

      const thread = await useCase.execute(
        new CreateThreadCommand({
          modelId: mockModelId,
          origin: notificationOrigin,
        }),
      );

      expect(findNotification.execute).toHaveBeenCalledWith(
        expect.objectContaining({ id: notification.id }),
      );
      expect(thread.origin).toEqual(notificationOrigin);
    });

    it("refuses another user's notification without creating a thread", async () => {
      findNotification.execute.mockRejectedValue(
        new NotificationNotFoundError(notification.id),
      );

      await expect(
        useCase.execute(
          new CreateThreadCommand({
            modelId: mockModelId,
            origin: notificationOrigin,
          }),
        ),
      ).rejects.toThrow(NotificationNotFoundError);
      expect(threadsRepository.create).not.toHaveBeenCalled();
    });

    it("attaches integrations of the user's org to the new thread", async () => {
      const integrationId = '88888888-8888-4888-8888-888888888888' as UUID;
      getMcpIntegrationsByIds.execute.mockResolvedValue([
        { id: integrationId },
      ]);

      const thread = await useCase.execute(
        new CreateThreadCommand({
          modelId: mockModelId,
          mcpIntegrationIds: [integrationId],
        }),
      );

      expect(thread.mcpIntegrationIds).toEqual([integrationId]);
    });

    it('refuses an integration outside the user’s org without creating a thread', async () => {
      getMcpIntegrationsByIds.execute.mockResolvedValue([]);

      await expect(
        useCase.execute(
          new CreateThreadCommand({
            modelId: mockModelId,
            mcpIntegrationIds: ['99999999-9999-4999-8999-999999999999'],
          }),
        ),
      ).rejects.toThrow(McpIntegrationNotFoundError);
      expect(threadsRepository.create).not.toHaveBeenCalled();
    });

    it('attaches knowledge bases the user can access to the new thread', async () => {
      const knowledgeBaseId = '66666666-6666-4666-8666-666666666666' as UUID;
      findAccessibleKnowledgeBases.execute.mockResolvedValue([
        { id: knowledgeBaseId, name: 'Satzungen' },
      ]);

      const thread = await useCase.execute(
        new CreateThreadCommand({
          modelId: mockModelId,
          knowledgeBaseIds: [knowledgeBaseId],
        }),
      );

      expect(thread.getUniqueKnowledgeBases()).toEqual([
        { id: knowledgeBaseId, name: 'Satzungen' },
      ]);
      expect(
        thread.knowledgeBaseAssignments?.[0].originSkillId,
      ).toBeUndefined();
    });

    it('refuses a knowledge base the user cannot access without creating a thread', async () => {
      findAccessibleKnowledgeBases.execute.mockResolvedValue([]);

      await expect(
        useCase.execute(
          new CreateThreadCommand({
            modelId: mockModelId,
            knowledgeBaseIds: ['99999999-9999-4999-8999-999999999999'],
          }),
        ),
      ).rejects.toThrow(KnowledgeBaseNotFoundError);
      expect(threadsRepository.create).not.toHaveBeenCalled();
    });

    it('does not look up a notification for an ordinary chat', async () => {
      const thread = await useCase.execute(
        new CreateThreadCommand({ modelId: mockModelId }),
      );

      expect(findNotification.execute).not.toHaveBeenCalled();
      expect(findReleaseNote.execute).not.toHaveBeenCalled();
      expect(thread.origin).toEqual({ kind: ThreadOriginKind.CHAT });
    });

    it('starts a chat about a release note', async () => {
      findReleaseNote.execute.mockResolvedValue({});

      const thread = await useCase.execute(
        new CreateThreadCommand({
          modelId: mockModelId,
          origin: {
            kind: ThreadOriginKind.RELEASE_NOTE,
            releaseNoteId: TEST_RELEASE_NOTE_ID,
          },
        }),
      );

      expect(findReleaseNote.execute).toHaveBeenCalledWith(
        expect.objectContaining({ id: TEST_RELEASE_NOTE_ID }),
      );
      expect(thread.origin).toEqual({
        kind: ThreadOriginKind.RELEASE_NOTE,
        releaseNoteId: TEST_RELEASE_NOTE_ID,
      });
    });

    it('refuses a release note that does not exist without creating a thread', async () => {
      findReleaseNote.execute.mockRejectedValue(
        new ReleaseNoteNotFoundError(TEST_RELEASE_NOTE_ID),
      );

      await expect(
        useCase.execute(
          new CreateThreadCommand({
            modelId: mockModelId,
            origin: {
              kind: ThreadOriginKind.RELEASE_NOTE,
              releaseNoteId: TEST_RELEASE_NOTE_ID,
            },
          }),
        ),
      ).rejects.toThrow(ReleaseNoteNotFoundError);
      expect(threadsRepository.create).not.toHaveBeenCalled();
    });

    it("checks a recording the chat is about within the chat's workspace", async () => {
      const recordingId = '77777777-7777-4777-8777-777777777777' as UUID;
      const workspaceId = '88888888-8888-4888-8888-888888888888' as UUID;
      findCitedRecording.execute.mockResolvedValue({});

      const thread = await useCase.execute(
        new CreateThreadCommand({
          modelId: mockModelId,
          workspaceId,
          origin: { kind: ThreadOriginKind.RECORDING, recordingId },
        }),
      );

      expect(findCitedRecording.execute).toHaveBeenCalledWith(
        expect.objectContaining({ recordingId, workspaceId }),
      );
      expect(thread.origin).toEqual({
        kind: ThreadOriginKind.RECORDING,
        recordingId,
      });
    });

    it('refuses a recording the user cannot read without creating a thread', async () => {
      const recordingId = '77777777-7777-4777-8777-777777777777' as UUID;
      findCitedRecording.execute.mockRejectedValue(
        new RecordingNotFoundError(recordingId),
      );

      await expect(
        useCase.execute(
          new CreateThreadCommand({
            modelId: mockModelId,
            origin: { kind: ThreadOriginKind.RECORDING, recordingId },
          }),
        ),
      ).rejects.toThrow(RecordingNotFoundError);
      expect(findCitedRecording.execute).toHaveBeenCalledWith(
        expect.objectContaining({ recordingId, workspaceId: null }),
      );
      expect(threadsRepository.create).not.toHaveBeenCalled();
    });
  });
});

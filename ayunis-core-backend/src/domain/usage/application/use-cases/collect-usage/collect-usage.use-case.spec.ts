import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CollectUsageUseCase } from './collect-usage.use-case';
import { CollectUsageCommand } from './collect-usage.command';
import { UsageRepository } from 'src/domain/usage/application/ports/usage.repository';
import {
  InvalidUsageDataError,
  UsageCollectionFailedError,
  UnexpectedUsageError,
} from 'src/domain/usage/application/usage.errors';
import { UsageCollectedEvent } from 'src/domain/usage/application/events/usage-collected.event';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { UUID } from 'crypto';
import { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { Usage } from 'src/domain/usage/domain/usage.entity';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { ContextService } from 'src/common/context/services/context.service';
import { GetCreditsPerEuroUseCase } from 'src/iam/platform-config/application/use-cases/get-credits-per-euro/get-credits-per-euro.use-case';
import { PlatformConfigNotFoundError } from 'src/iam/platform-config/application/platform-config.errors';
import { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';

type ContextKey = 'userId' | 'apiKeyId' | 'orgId';

describe('CollectUsageUseCase', () => {
  let useCase: CollectUsageUseCase;
  let mockUsageRepository: Partial<UsageRepository>;
  let mockContextService: Partial<ContextService>;
  let mockGetCreditsPerEuroUseCase: { execute: jest.Mock };
  let mockEventEmitter: { emitAsync: jest.Mock };

  const userId = 'user-id' as UUID;
  const apiKeyId = 'api-key-id' as UUID;
  const orgId = 'org-id' as UUID;
  const modelId = 'model-id' as UUID;
  const requestId = 'request-id' as UUID;

  const createMockModel = (
    overrides?: Partial<LanguageModel>,
  ): LanguageModel => {
    return new LanguageModel({
      id: modelId,
      name: 'test-model',
      aliases: ['test-model'],
      provider: ModelProvider.OPENAI,
      displayName: 'Test Model',
      canStream: true,
      canUseTools: true,
      isReasoning: false,
      canVision: false,
      contextWindowSize: 128_000,
      isArchived: false,
      ...overrides,
    });
  };

  beforeAll(async () => {
    mockUsageRepository = {
      save: jest.fn().mockResolvedValue(undefined),
    };

    mockContextService = {
      get: jest.fn((key?: 'userId' | 'apiKeyId' | 'orgId') => {
        if (key === 'userId') return userId;
        if (key === 'orgId') return orgId;
        return undefined;
      }) as any,
    };

    mockGetCreditsPerEuroUseCase = {
      execute: jest.fn().mockResolvedValue(100),
    };

    mockEventEmitter = {
      emitAsync: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CollectUsageUseCase,
        { provide: UsageRepository, useValue: mockUsageRepository },
        { provide: ContextService, useValue: mockContextService },
        {
          provide: GetCreditsPerEuroUseCase,
          useValue: mockGetCreditsPerEuroUseCase,
        },
        { provide: EventEmitter2, useValue: mockEventEmitter },
      ],
    }).compile();

    useCase = module.get<CollectUsageUseCase>(CollectUsageUseCase);
  });
  beforeEach(() => {
    jest.clearAllMocks();
    (mockContextService.get as jest.Mock).mockImplementation(
      (key?: ContextKey) => {
        if (key === 'userId') return userId;
        if (key === 'orgId') return orgId;
        return undefined;
      },
    );
    (mockUsageRepository.save as jest.Mock).mockResolvedValue(undefined);
    mockGetCreditsPerEuroUseCase.execute.mockResolvedValue(100);
    mockEventEmitter.emitAsync.mockResolvedValue([]);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('successful usage collection', () => {
    it('should collect usage successfully when model has no cost info', async () => {
      const model = createMockModel();
      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      await useCase.execute(command);

      expect(mockUsageRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          userId,
          apiKeyId: null,
          organizationId: orgId,
          providerModel: new ProviderModel(ModelProvider.OPENAI, 'test-model'),
          inputTokens: 100,
          outputTokens: 50,
          totalTokens: 150,
          cost: undefined,
          requestId,
        }),
      );
    });

    it('should attribute usage to apiKeyId when only apiKeyId is in context', async () => {
      jest.spyOn(mockContextService, 'get').mockImplementation(((
        key?: ContextKey,
      ) => {
        if (key === 'apiKeyId') return apiKeyId;
        if (key === 'orgId') return orgId;
        return undefined;
      }) as any);

      const model = createMockModel();
      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      await useCase.execute(command);

      expect(mockUsageRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: null,
          apiKeyId,
          organizationId: orgId,
        }),
      );
    });

    it('should collect usage with cost in EUR', async () => {
      const model = createMockModel({
        inputTokenCost: 1,
        outputTokenCost: 2,
      });

      const command = new CollectUsageCommand({
        model,
        inputTokens: 1000,
        outputTokens: 500,
        requestId,
      });

      await useCase.execute(command);

      expect(mockUsageRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          userId,
          organizationId: orgId,
          inputTokens: 1000,
          outputTokens: 500,
          totalTokens: 1500,
          cost: expect.any(Number) as number,
        }),
      );
    });

    it('should calculate cost correctly in EUR', async () => {
      const model = createMockModel({
        inputTokenCost: 1,
        outputTokenCost: 2,
      });

      const command = new CollectUsageCommand({
        model,
        inputTokens: 2000,
        outputTokens: 1000,
        requestId,
      });

      await useCase.execute(command);

      const saveMock = mockUsageRepository.save as jest.Mock<
        Promise<void>,
        [Usage]
      >;
      const saveCall = saveMock.mock.calls[0]?.[0];
      if (!saveCall) {
        throw new Error('save was not called');
      }
      // inputCost = (2000/1_000_000) * 1 = 0.002
      // outputCost = (1000/1_000_000) * 2 = 0.002
      // totalCost = 0.004
      expect(saveCall.cost).toBeCloseTo(0.004, 6);
    });

    it('should calculate cost for an image-generation model using the same per-million-token formula', async () => {
      const model = new ImageGenerationModel({
        id: modelId,
        name: 'gpt-image-1',
        provider: ModelProvider.AZURE,
        displayName: 'GPT Image 1',
        isArchived: false,
        inputTokenCost: 5,
        outputTokenCost: 40,
      });

      const command = new CollectUsageCommand({
        model,
        inputTokens: 200,
        outputTokens: 4096,
        requestId,
      });

      await useCase.execute(command);

      const saveMock = mockUsageRepository.save as jest.Mock<
        Promise<void>,
        [Usage]
      >;
      const saveCall = saveMock.mock.calls[0]?.[0];
      if (!saveCall) {
        throw new Error('save was not called');
      }
      // inputCost = (200 / 1_000_000) * 5 = 0.001
      // outputCost = (4096 / 1_000_000) * 40 = 0.16384
      // totalCost = 0.16484
      expect(saveCall.cost).toBeCloseTo(0.16484, 6);
      expect(saveCall.providerModel).toEqual(
        new ProviderModel(ModelProvider.AZURE, 'gpt-image-1'),
      );
    });

    it('should calculate and store small costs correctly', async () => {
      const model = createMockModel({
        inputTokenCost: 0.0001,
        outputTokenCost: 0.0001,
      });

      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      await useCase.execute(command);

      const saveMock = mockUsageRepository.save as jest.Mock<
        Promise<void>,
        [Usage]
      >;
      const saveCall = saveMock.mock.calls[0]?.[0];
      if (!saveCall) {
        throw new Error('save was not called');
      }
      // inputCost = (100/1_000_000) * 0.0001 = 0.00000001
      // outputCost = (50/1_000_000) * 0.0001 = 0.000000005
      // totalCost = 0.000000015
      expect(saveCall.cost).toBeCloseTo(0.000000015, 10);
    });

    it('should return undefined cost if model has no cost info', async () => {
      const model = createMockModel({
        inputTokenCost: undefined,
        outputTokenCost: undefined,
      });

      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      await useCase.execute(command);

      const saveMock = mockUsageRepository.save as jest.Mock<
        Promise<void>,
        [Usage]
      >;
      const saveCall = saveMock.mock.calls[0]?.[0];
      if (!saveCall) {
        throw new Error('save was not called');
      }
      expect(saveCall.cost).toBeUndefined();
    });

    it('should return undefined cost if only input cost is set', async () => {
      const model = createMockModel({
        inputTokenCost: 1,
        outputTokenCost: undefined,
      });

      const command = new CollectUsageCommand({
        model,
        inputTokens: 1000,
        outputTokens: 500,
        requestId,
      });

      await useCase.execute(command);

      const saveMock = mockUsageRepository.save as jest.Mock<
        Promise<void>,
        [Usage]
      >;
      const saveCall = saveMock.mock.calls[0]?.[0];
      if (!saveCall) {
        throw new Error('save was not called');
      }
      expect(saveCall.cost).toBeUndefined();
    });
  });

  describe('validation errors', () => {
    it('should throw InvalidUsageDataError for negative input tokens', async () => {
      const model = createMockModel();
      const command = new CollectUsageCommand({
        model,
        inputTokens: -1,
        outputTokens: 50,
        requestId,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        InvalidUsageDataError,
      );
      expect(mockUsageRepository.save).not.toHaveBeenCalled();
    });

    it('should throw InvalidUsageDataError for negative output tokens', async () => {
      const model = createMockModel();
      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: -1,
        requestId,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        InvalidUsageDataError,
      );
      expect(mockUsageRepository.save).not.toHaveBeenCalled();
    });

    it('should throw InvalidUsageDataError for negative total tokens', async () => {
      const model = createMockModel();
      const command = new CollectUsageCommand({
        model,
        inputTokens: -50,
        outputTokens: 50,
        requestId,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        InvalidUsageDataError,
      );
      expect(mockUsageRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('error handling', () => {
    it('should throw UsageCollectionFailedError when neither userId nor apiKeyId is in context', async () => {
      jest.spyOn(mockContextService, 'get').mockImplementation(((
        key?: ContextKey,
      ) => {
        if (key === 'orgId') return orgId;
        return undefined;
      }) as any);

      const model = createMockModel();
      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        UsageCollectionFailedError,
      );
      expect(mockUsageRepository.save).not.toHaveBeenCalled();
    });

    it('should throw UsageCollectionFailedError when orgId is missing from context', async () => {
      jest.spyOn(mockContextService, 'get').mockImplementation(((
        key?: ContextKey,
      ) => {
        if (key === 'userId') return userId;
        if (key === 'orgId') return undefined;
        return undefined;
      }) as any);

      const model = createMockModel();
      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        UsageCollectionFailedError,
      );
      expect(mockUsageRepository.save).not.toHaveBeenCalled();
    });

    it('should wrap repository errors in UnexpectedUsageError', async () => {
      const model = createMockModel();
      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      const repositoryError = new Error('Database connection failed');
      jest
        .spyOn(mockUsageRepository, 'save')
        .mockRejectedValue(repositoryError);

      await expect(useCase.execute(command)).rejects.toThrow(
        UnexpectedUsageError,
      );
    });

    it('should re-throw ApplicationError instances', async () => {
      const model = createMockModel();
      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      const appError = new InvalidUsageDataError('Test error');
      jest.spyOn(mockUsageRepository, 'save').mockRejectedValue(appError);

      await expect(useCase.execute(command)).rejects.toThrow(
        InvalidUsageDataError,
      );
    });

    it('should handle cost calculation gracefully when model has no cost info', async () => {
      const model = createMockModel({
        inputTokenCost: undefined,
        outputTokenCost: undefined,
      });

      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      await useCase.execute(command);

      // Should still save usage but without cost
      expect(mockUsageRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          cost: undefined,
        }),
      );
    });
  });

  describe('credits calculation', () => {
    it('should compute creditsConsumed correctly when creditsPerEuro is set', async () => {
      mockGetCreditsPerEuroUseCase.execute.mockResolvedValue(100);

      const model = createMockModel({
        inputTokenCost: 1,
        outputTokenCost: 2,
      });

      const command = new CollectUsageCommand({
        model,
        inputTokens: 2000,
        outputTokens: 1000,
        requestId,
      });

      await useCase.execute(command);

      const saveMock = mockUsageRepository.save as jest.Mock<
        Promise<void>,
        [Usage]
      >;
      const saveCall = saveMock.mock.calls[0]?.[0];
      if (!saveCall) {
        throw new Error('save was not called');
      }
      // cost = (2000/1_000_000)*1 + (1000/1_000_000)*2 = 0.004
      // creditsConsumed = 0.004 * 100 = 0.4
      expect(saveCall.creditsConsumed).toBeCloseTo(0.4, 6);
    });

    it('should set creditsConsumed to undefined when model has no cost info', async () => {
      const model = createMockModel({
        inputTokenCost: undefined,
        outputTokenCost: undefined,
      });

      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      await useCase.execute(command);

      const saveMock = mockUsageRepository.save as jest.Mock<
        Promise<void>,
        [Usage]
      >;
      const saveCall = saveMock.mock.calls[0]?.[0];
      if (!saveCall) {
        throw new Error('save was not called');
      }
      expect(saveCall.creditsConsumed).toBeUndefined();
      // Should not even call getCreditsPerEuro when cost is undefined
      expect(mockGetCreditsPerEuroUseCase.execute).not.toHaveBeenCalled();
    });

    it('should set creditsConsumed to undefined when creditsPerEuro is not configured', async () => {
      mockGetCreditsPerEuroUseCase.execute.mockRejectedValue(
        new PlatformConfigNotFoundError(PlatformConfigKey.CREDITS_PER_EURO),
      );

      const model = createMockModel({
        inputTokenCost: 1,
        outputTokenCost: 2,
      });

      const command = new CollectUsageCommand({
        model,
        inputTokens: 1000,
        outputTokens: 500,
        requestId,
      });

      await useCase.execute(command);

      const saveMock = mockUsageRepository.save as jest.Mock<
        Promise<void>,
        [Usage]
      >;
      const saveCall = saveMock.mock.calls[0]?.[0];
      if (!saveCall) {
        throw new Error('save was not called');
      }
      // Cost should still be calculated
      expect(saveCall.cost).toBeDefined();
      // But credits should be undefined (graceful fallback)
      expect(saveCall.creditsConsumed).toBeUndefined();
    });
  });

  describe('UsageCollectedEvent emission', () => {
    it('should emit UsageCollectedEvent after a successful save', async () => {
      const model = createMockModel({ name: 'gpt-4o-mini' });
      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
        mode: ModelMode.MAX,
      });

      await useCase.execute(command);

      expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
      const [eventName, payload] = mockEventEmitter.emitAsync.mock.calls[0];
      expect(eventName).toBe(UsageCollectedEvent.EVENT_NAME);
      expect(payload).toBeInstanceOf(UsageCollectedEvent);
      expect(
        (payload as UsageCollectedEvent).usage.providerModel.modelName,
      ).toBe('gpt-4o-mini');
      expect((payload as UsageCollectedEvent).mode).toBe(ModelMode.MAX);
      expect((payload as UsageCollectedEvent).usage.userId).toBe(userId);
      expect((payload as UsageCollectedEvent).usage.organizationId).toBe(orgId);
      expect((payload as UsageCollectedEvent).usage.totalTokens).toBe(150);
    });

    it('should not emit UsageCollectedEvent when save fails', async () => {
      jest
        .spyOn(mockUsageRepository, 'save')
        .mockRejectedValue(new Error('boom'));

      const model = createMockModel();
      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        UnexpectedUsageError,
      );
      expect(mockEventEmitter.emitAsync).not.toHaveBeenCalled();
    });

    it('should not throw when emitAsync rejects', async () => {
      mockEventEmitter.emitAsync.mockRejectedValue(
        new Error('listener failed'),
      );

      const model = createMockModel();
      const command = new CollectUsageCommand({
        model,
        inputTokens: 100,
        outputTokens: 50,
        requestId,
      });

      await expect(useCase.execute(command)).resolves.toBeUndefined();
    });
  });
});

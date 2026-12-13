import { createLoggerMock } from 'src/common/testing/logger.mock';
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { UpdateLanguageModelUseCase } from './update-language-model.use-case';
import { UpdateLanguageModelCommand } from './update-language-model.command';
import { ModelsRepository } from 'src/domain/models/application/ports/models.repository.port';
import { ClearDefaultsByCatalogModelIdUseCase } from 'src/domain/models/application/use-cases/clear-defaults-by-catalog-model-id/clear-defaults-by-catalog-model-id.use-case';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelTier } from 'src/domain/models/domain/value-objects/model-tier.enum';
import {
  ModelAlreadyExistsError,
  ModelNotFoundByIdError,
} from 'src/domain/models/application/models.errors';
import type { UUID } from 'crypto';

describe('UpdateLanguageModelUseCase', () => {
  const logger = createLoggerMock();
  let useCase: UpdateLanguageModelUseCase;
  let modelsRepository: jest.Mocked<ModelsRepository>;
  let clearDefaultsUseCase: jest.Mocked<ClearDefaultsByCatalogModelIdUseCase>;

  const mockModelId = '123e4567-e89b-12d3-a456-426614174001' as UUID;

  beforeAll(async () => {
    const mockModelsRepository = {
      findOne: jest.fn(),
      save: jest.fn(),
      findAll: jest.fn(),
      findOneLanguage: jest.fn(),
      findOneEmbedding: jest.fn(),
      delete: jest.fn(),
    };

    const mockClearDefaultsUseCase = {
      execute: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateLanguageModelUseCase,
        { provide: ModelsRepository, useValue: mockModelsRepository },
        {
          provide: ClearDefaultsByCatalogModelIdUseCase,
          useValue: mockClearDefaultsUseCase,
        },
      ],
    }).compile();

    useCase = module.get<UpdateLanguageModelUseCase>(
      UpdateLanguageModelUseCase,
    );
    modelsRepository = module.get(ModelsRepository);
    clearDefaultsUseCase = module.get(ClearDefaultsByCatalogModelIdUseCase);

    // Mock logger
    logger.log.mockImplementation();
    logger.debug.mockImplementation();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const createMockLanguageModel = (
    id: UUID,
    isArchived: boolean,
    tier?: ModelTier,
    hasProviderFault?: boolean,
    contextWindowSize = 200_000,
  ): LanguageModel => {
    return new LanguageModel({
      id,
      name: 'gpt-4',
      aliases: ['gpt-4'],
      displayName: 'GPT-4',
      provider: ModelProvider.OPENAI,
      canStream: true,
      isReasoning: false,
      isArchived,
      canUseTools: true,
      canVision: false,
      contextWindowSize,
      tier,
      hasProviderFault,
    });
  };

  const createUpdateCommand = (
    id: UUID,
    isArchived: boolean,
    tier?: ModelTier,
    hasProviderFault?: boolean,
    contextWindowSize = 200_000,
  ): UpdateLanguageModelCommand => {
    return new UpdateLanguageModelCommand({
      id,
      name: 'gpt-4',
      aliases: ['gpt-4'],
      displayName: 'GPT-4',
      provider: ModelProvider.OPENAI,
      canStream: true,
      isReasoning: false,
      isArchived,
      canUseTools: true,
      canVision: false,
      contextWindowSize,
      tier,
      hasProviderFault,
    });
  };

  describe('execute', () => {
    it('should call clearDefaultsUseCase when isArchived changes from false to true', async () => {
      // Arrange
      const existingModel = createMockLanguageModel(mockModelId, false);
      const command = createUpdateCommand(mockModelId, true);

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockResolvedValue();
      clearDefaultsUseCase.execute.mockResolvedValue();

      // Act
      await useCase.execute(command);

      // Assert
      expect(clearDefaultsUseCase.execute).toHaveBeenCalledTimes(1);
      expect(clearDefaultsUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          catalogModelId: mockModelId,
        }),
      );
    });

    it.each([
      {
        name: 'model was already archived',
        wasArchived: true,
        isArchived: true,
      },
      {
        name: 'unarchiving (true -> false)',
        wasArchived: true,
        isArchived: false,
      },
      {
        name: 'isArchived remains false',
        wasArchived: false,
        isArchived: false,
      },
    ])(
      'should NOT call clearDefaultsUseCase when $name',
      async ({ wasArchived, isArchived }) => {
        modelsRepository.findOne.mockResolvedValue(
          createMockLanguageModel(mockModelId, wasArchived),
        );
        modelsRepository.save.mockResolvedValue();

        await useCase.execute(createUpdateCommand(mockModelId, isArchived));

        expect(clearDefaultsUseCase.execute).not.toHaveBeenCalled();
      },
    );

    it('should save the model before clearing defaults', async () => {
      // Arrange
      const existingModel = createMockLanguageModel(mockModelId, false);
      const command = createUpdateCommand(mockModelId, true);

      const callOrder: string[] = [];

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockImplementation(async () => {
        callOrder.push('save');
      });
      clearDefaultsUseCase.execute.mockImplementation(async () => {
        callOrder.push('clearDefaults');
      });

      // Act
      await useCase.execute(command);

      // Assert
      expect(callOrder).toEqual(['save', 'clearDefaults']);
    });

    it('should reject a name and provider used by another model', async () => {
      const conflictingModelId = '123e4567-e89b-12d3-a456-426614174002' as UUID;
      const existingModel = createMockLanguageModel(mockModelId, false);
      const conflictingModel = createMockLanguageModel(
        conflictingModelId,
        false,
      );
      const command = createUpdateCommand(mockModelId, false);

      modelsRepository.findOne
        .mockResolvedValueOnce(existingModel)
        .mockResolvedValueOnce(conflictingModel);

      await expect(useCase.execute(command)).rejects.toThrow(
        ModelAlreadyExistsError,
      );
      expect(modelsRepository.save).not.toHaveBeenCalled();
    });

    it('should allow an unchanged name and provider', async () => {
      const existingModel = createMockLanguageModel(mockModelId, false);
      const command = createUpdateCommand(mockModelId, false);

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockResolvedValue();

      await expect(useCase.execute(command)).resolves.toEqual(
        expect.objectContaining({ id: mockModelId }),
      );
    });

    it('should allow a unique name and provider', async () => {
      const existingModel = createMockLanguageModel(mockModelId, false);
      const command = createUpdateCommand(mockModelId, false);

      modelsRepository.findOne
        .mockResolvedValueOnce(existingModel)
        .mockResolvedValueOnce(undefined);
      modelsRepository.save.mockResolvedValue();

      await expect(useCase.execute(command)).resolves.toEqual(
        expect.objectContaining({ id: mockModelId }),
      );
    });

    it('should throw ModelNotFoundByIdError when model does not exist', async () => {
      // Arrange
      const command = createUpdateCommand(mockModelId, true);

      modelsRepository.findOne.mockResolvedValue(undefined);

      // Act & Assert
      await expect(useCase.execute(command)).rejects.toThrow(
        ModelNotFoundByIdError,
      );
      expect(modelsRepository.save).not.toHaveBeenCalled();
      expect(clearDefaultsUseCase.execute).not.toHaveBeenCalled();
    });

    it('should return the updated model', async () => {
      // Arrange
      const existingModel = createMockLanguageModel(mockModelId, false);
      const command = createUpdateCommand(mockModelId, true);

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockResolvedValue();
      clearDefaultsUseCase.execute.mockResolvedValue();

      // Act
      const result = await useCase.execute(command);

      // Assert
      expect(result).toBeInstanceOf(LanguageModel);
      expect(result.id).toBe(mockModelId);
      expect(result.isArchived).toBe(true);
    });

    it('should log when model is being archived', async () => {
      // Arrange
      const existingModel = createMockLanguageModel(mockModelId, false);
      const command = createUpdateCommand(mockModelId, true);

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockResolvedValue();
      clearDefaultsUseCase.execute.mockResolvedValue();

      const logSpy = logger.log;

      // Act
      await useCase.execute(command);

      // Assert
      expect(logSpy).toHaveBeenCalledWith(
        { modelId: mockModelId },
        'Model is being archived, clearing defaults',
      );
    });

    it('should forward tier into the saved language model when set', async () => {
      // Arrange
      const existingModel = createMockLanguageModel(mockModelId, false);
      const command = createUpdateCommand(mockModelId, false, ModelTier.HIGH);

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockResolvedValue();

      // Act
      const result = await useCase.execute(command);

      // Assert
      expect(result).toBeInstanceOf(LanguageModel);
      expect(result.tier).toBe(ModelTier.HIGH);
      expect(modelsRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ tier: ModelTier.HIGH }),
      );
    });

    it('preserves an existing provider fault when the update omits the status', async () => {
      const existingModel = createMockLanguageModel(
        mockModelId,
        false,
        undefined,
        true,
      );
      const command = createUpdateCommand(mockModelId, false);

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockResolvedValue();

      const result = await useCase.execute(command);

      expect(result.hasProviderFault).toBe(true);
    });

    describe('token costs', () => {
      const pricedModel = new LanguageModel({
        ...createMockLanguageModel(mockModelId, false),
        inputTokenCost: 3,
        outputTokenCost: 15,
      });

      function savedModel(): LanguageModel {
        return modelsRepository.save.mock.calls[0][0] as LanguageModel;
      }

      beforeEach(() => {
        modelsRepository.findOne
          .mockResolvedValueOnce(pricedModel)
          .mockResolvedValueOnce(undefined);
      });

      it('keeps the stored price when the update omits the costs', async () => {
        await useCase.execute(createUpdateCommand(mockModelId, false));

        expect(savedModel()).toMatchObject({
          inputTokenCost: 3,
          outputTokenCost: 15,
        });
      });

      it('clears the stored price when the update sends null costs', async () => {
        await useCase.execute(
          new UpdateLanguageModelCommand({
            ...createUpdateCommand(mockModelId, false),
            inputTokenCost: null,
            outputTokenCost: null,
          }),
        );

        expect(savedModel().inputTokenCost).toBeUndefined();
        expect(savedModel().outputTokenCost).toBeUndefined();
      });

      it('stores a zero price as free rather than unpriced', async () => {
        await useCase.execute(
          new UpdateLanguageModelCommand({
            ...createUpdateCommand(mockModelId, false),
            inputTokenCost: 0,
            outputTokenCost: 0,
          }),
        );

        expect(savedModel()).toMatchObject({
          inputTokenCost: 0,
          outputTokenCost: 0,
        });
      });
    });

    it('clears an existing provider fault when explicitly set to false', async () => {
      const existingModel = createMockLanguageModel(
        mockModelId,
        false,
        undefined,
        true,
      );
      const command = createUpdateCommand(mockModelId, false, undefined, false);

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockResolvedValue();

      const result = await useCase.execute(command);

      expect(result.hasProviderFault).toBe(false);
    });

    it('updates the context window size when provided', async () => {
      const existingModel = createMockLanguageModel(
        mockModelId,
        false,
        undefined,
        undefined,
        32_000,
      );
      const command = createUpdateCommand(
        mockModelId,
        false,
        undefined,
        undefined,
        128_000,
      );

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockResolvedValue();

      const result = await useCase.execute(command);

      expect(result).toHaveProperty('contextWindowSize', 128_000);
      expect(modelsRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ contextWindowSize: 128_000 }),
      );
    });

    it('should clear tier when omitted from the command (full-replace semantics)', async () => {
      // Arrange — existing model has a tier set; the update command omits it.
      // The use case treats updates as a full replace, so the saved model
      // must have its tier cleared rather than carried over from the existing row.
      const existingModel = createMockLanguageModel(
        mockModelId,
        false,
        ModelTier.HIGH,
      );
      const command = createUpdateCommand(mockModelId, false);

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockResolvedValue();

      // Act
      const result = await useCase.execute(command);

      // Assert
      expect(existingModel.tier).toBe(ModelTier.HIGH);
      expect(result.tier).toBeUndefined();
      expect(modelsRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ tier: undefined }),
      );
    });

    it('keeps the original creation date when a catalog edit is saved', async () => {
      const createdAt = new Date('2026-01-05T09:00:00Z');
      const existingModel = new LanguageModel({
        id: mockModelId,
        name: 'gpt-4',
        aliases: ['gpt-4'],
        displayName: 'GPT-4',
        provider: ModelProvider.OPENAI,
        canStream: true,
        isReasoning: false,
        isArchived: false,
        canUseTools: true,
        canVision: false,
        contextWindowSize: 200_000,
        createdAt,
      });

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockResolvedValue();

      await useCase.execute(createUpdateCommand(mockModelId, false));

      expect(modelsRepository.save.mock.calls[0][0].createdAt).toEqual(
        createdAt,
      );
    });

    it('should not log archival message when model is not being archived', async () => {
      // Arrange
      const existingModel = createMockLanguageModel(mockModelId, false);
      const command = createUpdateCommand(mockModelId, false);

      modelsRepository.findOne.mockResolvedValue(existingModel);
      modelsRepository.save.mockResolvedValue();

      const logSpy = logger.log;

      // Act
      await useCase.execute(command);

      // Assert
      expect(logSpy).not.toHaveBeenCalledWith(
        expect.anything(),
        'Model is being archived, clearing defaults',
      );
    });
  });
});
